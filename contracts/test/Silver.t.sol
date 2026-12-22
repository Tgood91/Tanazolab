// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {Ownable} from "solady/auth/Ownable.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";
import {DeploySilver} from "../script/DeploySilver.s.sol";
import {CalgaryMarketplace} from "../src/CalgaryMarketplace.sol";
import {SilverEscrow} from "../src/SilverEscrow.sol";
import {SilverPricer} from "../src/SilverPricer.sol";
import {MockUSDC} from "./MockUSDC.sol";
import {vm} from "./Vm.sol";

abstract contract SilverBase {
    uint256 constant SIGNER_KEY = 0xA11CE;
    uint256 constant RESERVE = 1_000e6;
    address constant ANA = address(0xA4A);
    address constant BEN = address(0xBE4);
    bytes32 constant CAR = keccak256("skyline-bnr34");

    MockUSDC usdc;
    SilverPricer pricer;
    SilverEscrow escrow;
    CalgaryMarketplace market;

    function setUp() public virtual {
        vm.warp(1_800_000_000);
        usdc = new MockUSDC();
        pricer = new SilverPricer();
        escrow = new SilverEscrow(address(usdc), vm.addr(SIGNER_KEY), pricer);
        market = new CalgaryMarketplace(address(usdc), escrow);
        escrow.setRevenueDepositor(address(market));
        usdc.mint(address(escrow), RESERVE);
        list(CAR, 2_000, 15, 1, true);
    }

    function list(bytes32 id, uint64 price, uint32 stock, uint32 perPlayer, bool active) internal {
        bytes32[] memory ids = new bytes32[](1);
        CalgaryMarketplace.Listing[] memory values = new CalgaryMarketplace.Listing[](1);
        ids[0] = id;
        values[0] = CalgaryMarketplace.Listing(price, stock, perPlayer, active);
        market.setListings(ids, values);
    }

    function make(address player, uint256 silver, uint256 nonce)
        internal
        view
        returns (SilverEscrow.SilverClaim memory)
    {
        return SilverEscrow.SilverClaim(player, silver, silver * 5000, nonce, block.timestamp + 1 hours);
    }

    function sign(uint256 key, SilverEscrow.SilverClaim memory c) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, escrow.hashClaim(c));
        return abi.encodePacked(r, s, v);
    }

    function pay(SilverEscrow.SilverClaim memory c) internal {
        escrow.claim(c, sign(SIGNER_KEY, c));
    }

    function buyAs(address player, bytes32 id, uint256 quantity) internal {
        (uint64 price,,,) = market.listings(id);
        uint256 cost = uint256(price) * quantity * 5000;
        usdc.mint(player, cost);
        vm.prank(player);
        usdc.approve(address(market), cost);
        vm.prank(player);
        market.buy(id, quantity, cost);
    }
}

contract SilverEscrowTest is SilverBase {
    function payReverts(SilverEscrow.SilverClaim memory c, bytes4 err) internal {
        bytes memory sig = sign(SIGNER_KEY, c);
        vm.expectRevert(err);
        escrow.claim(c, sig);
    }

    function test_PaysTenThousandAndSeventeenSilver() public {
        pay(make(ANA, 10_017, 1));
        assert(usdc.balanceOf(ANA) == 50_085_000);
        assert(escrow.reserveMicro() == RESERVE - 50_085_000);
    }

    /// The digest is rebuilt from the published EIP-712 text, not from the contract.
    function test_DigestMatchesEip712() public view {
        SilverEscrow.SilverClaim memory c = make(ANA, 7, 9);
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("SilverEscrow"),
                keccak256("1"),
                block.chainid,
                address(escrow)
            )
        );
        bytes32 body = keccak256(
            abi.encode(
                keccak256(
                    "SilverClaim(address player,uint256 silverAmount,uint256 usdcMicro,uint256 nonce,uint256 expiry)"
                ),
                c.player,
                c.silverAmount,
                c.usdcMicro,
                c.nonce,
                c.expiry
            )
        );
        assert(escrow.hashClaim(c) == keccak256(abi.encodePacked("\x19\x01", domain, body)));
    }

    function testFuzz_PegIsExact(uint256 silver) public view {
        silver %= type(uint256).max / 5000 + 1;
        assert(pricer.toMicroUsdc(silver) == silver * 5000);
    }

    function testFuzz_PegOverflowReverts(uint256 silver) public view {
        uint256 limit = type(uint256).max / 5000;
        silver = limit + 1 + silver % (type(uint256).max - limit);
        try pricer.toMicroUsdc(silver) {
            assert(false);
        } catch {}
    }

    function testFuzz_InCapPaysThePegToThePlayer(uint256 silver, uint256 nonce, address submitter) public {
        vm.assume(submitter != address(0));
        silver = 1 + silver % 20_000;
        SilverEscrow.SilverClaim memory c = make(ANA, silver, nonce);
        bytes memory sig = sign(SIGNER_KEY, c);
        vm.prank(submitter);
        escrow.claim(c, sig);
        assert(usdc.balanceOf(ANA) == silver * 5000);
        payReverts(c, SilverEscrow.NonceAlreadyUsed.selector);
    }

    function testFuzz_OverCapReverts(uint256 silver) public {
        silver = 20_001 + silver % 1e30;
        payReverts(make(ANA, silver, 1), SilverEscrow.PlayerDailyCapExceeded.selector);
    }

    function testFuzz_PlayerDailyTotalIsCapped(uint256 a, uint256 b) public {
        a = 1 + a % 20_000;
        b = 1 + b % 20_000;
        pay(make(ANA, a, 1));
        if (a + b > 20_000) payReverts(make(ANA, b, 2), SilverEscrow.PlayerDailyCapExceeded.selector);
        else pay(make(ANA, b, 2));
        vm.warp(block.timestamp + 1 days);
        pay(make(ANA, b, 3));
    }

    /// Many addresses get round the player cap, but not the global one.
    function testFuzz_ManyPlayersCannotPassGlobalCap(uint256[8] memory amounts) public {
        uint256 total;
        for (uint160 i; i < 8; i++) {
            uint256 silver = 1 + amounts[i] % 20_000;
            SilverEscrow.SilverClaim memory c = make(address(0x9000 + i), silver, 1);
            if (total + silver > 100_000) {
                payReverts(c, SilverEscrow.GlobalDailyCapExceeded.selector);
            } else {
                pay(c);
                total += silver;
            }
        }
        assert(escrow.globalSilverOnDay(block.timestamp / 1 days) == total && total <= 100_000);
        assert(escrow.reserveMicro() == RESERVE - total * 5000);
    }

    function testFuzz_PegMismatchReverts(uint256 silver, uint256 micro) public {
        silver = 1 + silver % 20_000;
        vm.assume(micro != silver * 5000);
        SilverEscrow.SilverClaim memory c = make(ANA, silver, 1);
        c.usdcMicro = micro;
        payReverts(c, SilverEscrow.PegMismatch.selector);
    }

    function testFuzz_OnlyTheServerKeyWorks(uint256 key) public {
        key = 1 + key % 1e70;
        vm.assume(key != SIGNER_KEY);
        SilverEscrow.SilverClaim memory c = make(ANA, 5, 1);
        bytes memory sig = sign(key, c);
        vm.expectRevert(SilverEscrow.InvalidSigner.selector);
        escrow.claim(c, sig);
    }

    /// Changing any signed field after signing breaks the signature.
    function testFuzz_ClaimCannotBeEdited(uint256 field, address player, uint256 nonce, uint256 extra) public {
        SilverEscrow.SilverClaim memory c = make(ANA, 5, 1);
        bytes memory sig = sign(SIGNER_KEY, c);
        field %= 4;
        if (field == 0) {
            vm.assume(player != ANA);
            c.player = player;
        } else if (field == 1) {
            vm.assume(nonce != 1);
            c.nonce = nonce;
        } else if (field == 2) {
            c.expiry += 1 + extra % 1e18;
        } else {
            c.silverAmount = 6 + extra % 19_000;
            c.usdcMicro = c.silverAmount * 5000;
        }
        vm.expectRevert(SilverEscrow.InvalidSigner.selector);
        escrow.claim(c, sig);
    }

    function testFuzz_ExpiredReverts(uint256 late) public {
        SilverEscrow.SilverClaim memory c = make(ANA, 5, 1);
        vm.warp(c.expiry + 1 + late % 1e12);
        payReverts(c, SilverEscrow.ClaimExpired.selector);
    }

    function testFuzz_RevenueAndReserveStaySeparate(uint256 quantity, uint256 out) public {
        list("ammo", 420, 1_000, 0, true);
        quantity = 1 + quantity % 1_000;
        buyAs(BEN, "ammo", quantity);
        uint256 revenue = quantity * 420 * 5000;
        assert(escrow.revenueMicro() == revenue && escrow.reserveMicro() == RESERVE);
        if (out > revenue) {
            vm.expectRevert(SilverEscrow.InsufficientRevenue.selector);
            escrow.withdrawRevenue(ANA, out);
        } else {
            escrow.withdrawRevenue(ANA, out);
            assert(usdc.balanceOf(ANA) == out && escrow.revenueMicro() == revenue - out);
        }
        assert(escrow.reserveMicro() == RESERVE);
    }

    function testFuzz_OnlyOwnerControls(address caller, uint256 which) public {
        vm.assume(caller != address(this));
        bytes4 denied = Ownable.Unauthorized.selector;
        which %= 7;
        vm.expectRevert(denied);
        vm.prank(caller);
        if (which == 0) escrow.withdrawRevenue(caller, 0);
        else if (which == 1) escrow.withdrawReserve(caller, 0);
        else if (which == 2) escrow.setSigner(caller);
        else if (which == 3) escrow.setRevenueDepositor(caller);
        else if (which == 4) escrow.setGlobalDailyCap(0);
        else if (which == 5) escrow.setPaused(true);
        else escrow.setFrozen(caller, false);
    }

    function testFuzz_OnlyMarketplaceDeposits(address caller) public {
        vm.assume(caller != address(market));
        vm.expectRevert(SilverEscrow.OnlyRevenueDepositor.selector);
        vm.prank(caller);
        escrow.depositRevenue(1);
    }

    /// Even a fully compromised marketplace address gets nothing out.
    function test_MarketplaceCannotTouchReserve() public {
        vm.expectRevert(Ownable.Unauthorized.selector);
        vm.prank(address(market));
        escrow.withdrawRevenue(address(market), 1);
        vm.expectRevert(SafeTransferLib.TransferFromFailed.selector);
        vm.prank(address(market));
        escrow.depositRevenue(1);
        assert(escrow.reserveMicro() == RESERVE && escrow.revenueMicro() == 0);
    }

    function test_ClaimsNeverSpendRevenue() public {
        buyAs(BEN, CAR, 1);
        escrow.setPaused(true);
        escrow.withdrawReserve(address(this), RESERVE);
        escrow.setPaused(false);
        payReverts(make(ANA, 1, 1), SilverEscrow.InsufficientReserve.selector);
    }

    function test_FreezePauseAndZero() public {
        payReverts(make(ANA, 0, 1), SilverEscrow.ZeroAmount.selector);
        escrow.setFrozen(ANA, true);
        payReverts(make(ANA, 5, 1), SilverEscrow.PlayerFrozen.selector);
        pay(make(BEN, 5, 1));
        escrow.setFrozen(ANA, false);
        escrow.setPaused(true);
        payReverts(make(ANA, 5, 1), SilverEscrow.Paused.selector);
        escrow.setPaused(false);
        pay(make(ANA, 5, 1));
    }

    function test_ReserveWithdrawalNeedsPauseAndIsBounded() public {
        vm.expectRevert(SilverEscrow.NotPaused.selector);
        escrow.withdrawReserve(ANA, 1);
        escrow.setPaused(true);
        vm.expectRevert(SilverEscrow.InsufficientReserve.selector);
        escrow.withdrawReserve(ANA, RESERVE + 1);
        escrow.withdrawReserve(ANA, RESERVE);
        assert(usdc.balanceOf(ANA) == RESERVE);
    }

    function test_SignerRotationKillsOldClaims() public {
        SilverEscrow.SilverClaim memory c = make(ANA, 5, 1);
        bytes memory old = sign(SIGNER_KEY, c);
        escrow.setSigner(vm.addr(0xB0B));
        vm.expectRevert(SilverEscrow.InvalidSigner.selector);
        escrow.claim(c, old);
        escrow.claim(c, sign(0xB0B, c));
        vm.expectRevert(SilverEscrow.SignerMustDiffer.selector);
        escrow.setSigner(address(this));
        vm.expectRevert(SilverEscrow.ZeroAddress.selector);
        escrow.setSigner(address(0));
    }

    function test_OwnershipIsTwoStep() public {
        vm.expectRevert(SilverEscrow.UseTwoStepHandover.selector);
        escrow.transferOwnership(ANA);
        vm.expectRevert(SilverEscrow.RenounceDisabled.selector);
        escrow.renounceOwnership();
        vm.prank(ANA);
        escrow.requestOwnershipHandover();
        assert(escrow.owner() == address(this));
        escrow.completeOwnershipHandover(ANA);
        assert(escrow.owner() == ANA);
    }

    function test_BlockedPlayerKeepsTheClaim() public {
        usdc.setBlocked(ANA, true);
        payReverts(make(ANA, 5, 1), SafeTransferLib.TransferFailed.selector);
        assert(!escrow.nonceUsed(ANA, 1));
    }
}

contract CalgaryMarketplaceTest is SilverBase {
    function buyReverts(address player, bytes32 id, uint256 quantity, uint256 max, bytes4 err) internal {
        vm.expectRevert(err);
        vm.prank(player);
        market.buy(id, quantity, max);
    }

    function testFuzz_BuyChargesPegAndHoldsNothing(uint64 price, uint32 stock, uint256 quantity) public {
        price = uint64(1 + uint256(price) % type(uint64).max);
        stock = uint32(1 + uint256(stock) % type(uint32).max);
        quantity = 1 + quantity % stock;
        list("x", price, stock, 0, true);
        buyAs(ANA, "x", quantity);
        uint256 cost = uint256(price) * quantity * 5000;
        (, uint32 left,,) = market.listings("x");
        assert(left == stock - quantity && market.bought(ANA, "x") == quantity);
        assert(escrow.revenueMicro() == cost && escrow.reserveMicro() == RESERVE);
        assert(usdc.balanceOf(address(market)) == 0 && usdc.allowance(address(market), address(escrow)) == 0);
    }

    function testFuzz_StockAndLimitHold(uint8 stock, uint8 limit, uint8[6] memory amounts) public {
        list("x", 1, stock, limit, true);
        uint256 sold;
        for (uint256 i; i < 6; i++) {
            address player = i % 2 == 0 ? ANA : BEN;
            uint256 n = 1 + uint256(amounts[i]) % 60;
            if (sold + n > stock) {
                buyReverts(player, "x", n, 1e18, CalgaryMarketplace.OutOfStock.selector);
            } else if (limit != 0 && market.bought(player, "x") + n > limit) {
                buyReverts(player, "x", n, 1e18, CalgaryMarketplace.PlayerLimit.selector);
            } else {
                buyAs(player, "x", n);
                sold += n;
            }
        }
        assert(sold <= stock && escrow.revenueMicro() == sold * 5000);
    }

    function testFuzz_NeverChargesAboveMaximum(uint256 max) public {
        max %= 2_000 * 5000;
        buyReverts(ANA, CAR, 1, max, CalgaryMarketplace.PriceAboveMaximum.selector);
    }

    function testFuzz_OnlyOwnerControls(address caller, bool which) public {
        vm.assume(caller != address(this));
        vm.expectRevert(Ownable.Unauthorized.selector);
        vm.prank(caller);
        if (which) market.setPaused(true);
        else market.setListings(new bytes32[](0), new CalgaryMarketplace.Listing[](0));
    }

    function testFuzz_UnlistedIsNotForSale(bytes32 id, uint256 quantity) public {
        vm.assume(id != CAR);
        buyReverts(ANA, id, quantity, type(uint256).max, CalgaryMarketplace.NotForSale.selector);
    }

    function test_OneCarPerPlayer() public {
        buyAs(ANA, CAR, 1);
        buyReverts(ANA, CAR, 1, 1e18, CalgaryMarketplace.PlayerLimit.selector);
        buyAs(BEN, CAR, 1);
    }

    function test_BadInputsAndPause() public {
        buyReverts(ANA, CAR, 0, 1e18, CalgaryMarketplace.ZeroQuantity.selector);
        market.setPaused(true);
        buyReverts(ANA, CAR, 1, 1e18, CalgaryMarketplace.Paused.selector);
        vm.expectRevert(CalgaryMarketplace.LengthMismatch.selector);
        market.setListings(new bytes32[](1), new CalgaryMarketplace.Listing[](0));
        CalgaryMarketplace.Listing[] memory free = new CalgaryMarketplace.Listing[](1);
        free[0].active = true;
        vm.expectRevert(CalgaryMarketplace.ZeroPrice.selector);
        market.setListings(new bytes32[](1), free);
        vm.expectRevert(CalgaryMarketplace.UseTwoStepHandover.selector);
        market.transferOwnership(ANA);
        vm.expectRevert(CalgaryMarketplace.RenounceDisabled.selector);
        market.renounceOwnership();
        MockUSDC other = new MockUSDC();
        vm.expectRevert(CalgaryMarketplace.WrongEscrow.selector);
        new CalgaryMarketplace(address(other), escrow);
    }

    function test_UnpaidPurchaseChangesNothing() public {
        buyReverts(ANA, CAR, 1, 1e18, SafeTransferLib.TransferFromFailed.selector);
        (, uint32 left,,) = market.listings(CAR);
        assert(left == 15 && market.bought(ANA, CAR) == 0);
    }

    function testFuzz_DeployScriptRefusesOtherChains(uint64 id) public {
        vm.assume(id != 84532 && id != 0);
        DeploySilver script = new DeploySilver();
        vm.chainId(id);
        vm.expectRevert(DeploySilver.BaseSepoliaOnly.selector);
        script.run();
    }
}

/// @dev Random claims, purchases and revenue withdrawals in any order.
contract SilverHandler is SilverBase {
    uint256 public paid;
    uint256 public earned;
    uint256 public withdrawn;
    uint256 nonce;

    function claimSome(uint256 who, uint256 silver) external {
        address player = address(uint160(0x9000 + who % 5));
        uint256 day = block.timestamp / 1 days;
        uint256 room = 20_000 - escrow.playerSilverOnDay(player, day);
        uint256 roomAll = 100_000 - escrow.globalSilverOnDay(day);
        uint256 roomUsdc = escrow.reserveMicro() / 5000;
        if (roomAll < room) room = roomAll;
        if (roomUsdc < room) room = roomUsdc;
        if (room == 0) return;
        silver = 1 + silver % room;
        pay(make(player, silver, ++nonce));
        paid += silver * 5000;
    }

    function buySome(uint256 who, uint256 quantity) external {
        list("ammo", 420, 1_000, 0, true);
        quantity = 1 + quantity % 50;
        buyAs(address(uint160(0x9000 + who % 5)), "ammo", quantity);
        earned += quantity * 420 * 5000;
    }

    function withdrawSome(uint256 amount) external {
        amount %= escrow.revenueMicro() + 1;
        escrow.withdrawRevenue(address(0xFEE), amount);
        withdrawn += amount;
    }

    function nextDay() external {
        vm.warp(block.timestamp + 1 days);
    }

    function check() external view returns (bool) {
        return escrow.revenueMicro() == earned - withdrawn && escrow.reserveMicro() == RESERVE - paid
            && usdc.balanceOf(address(market)) == 0;
    }
}

contract SilverInvariantTest {
    SilverHandler handler;

    function setUp() public {
        handler = new SilverHandler();
        handler.setUp();
    }

    struct FuzzSelector {
        address addr;
        bytes4[] selectors;
    }

    function targetContracts() external view returns (address[] memory t) {
        t = new address[](1);
        t[0] = address(handler);
    }

    function targetSelectors() external view returns (FuzzSelector[] memory t) {
        t = new FuzzSelector[](1);
        t[0].addr = address(handler);
        t[0].selectors = new bytes4[](4);
        t[0].selectors[0] = SilverHandler.claimSome.selector;
        t[0].selectors[1] = SilverHandler.buySome.selector;
        t[0].selectors[2] = SilverHandler.withdrawSome.selector;
        t[0].selectors[3] = SilverHandler.nextDay.selector;
    }

    function invariant_BothPotsAddUp() external view {
        assert(handler.check());
    }
}
