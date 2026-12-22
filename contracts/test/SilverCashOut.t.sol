// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {SilverCashOut} from "../src/SilverCashOut.sol";
import {MockUSDC} from "./MockUSDC.sol";
import {vm} from "./Vm.sol";

contract EighteenDecimals is ERC20("x", "x") {}

contract SilverCashOutTest {
    uint256 constant SIGNER_KEY = 0xA11CE;
    uint256 constant OTHER_KEY = 0xBAD;
    uint256 constant TREASURY = 1_000_000e6;
    uint256 constant GLOBAL_CAP = 50_000;
    address constant ANA = address(0xA4A);
    address constant BEN = address(0xBE4);

    MockUSDC usdc;
    SilverCashOut cash;

    event CashedOut(address indexed player, uint256 indexed nonce, uint256 silverAmount, uint256 usdcMicro);

    function setUp() public {
        vm.warp(1_800_000_000);
        usdc = new MockUSDC();
        cash = new SilverCashOut(usdc, address(this), vm.addr(SIGNER_KEY), GLOBAL_CAP);
        usdc.mint(address(cash), TREASURY);
    }

    function make(address player, uint256 silver, uint256 nonce)
        internal
        view
        returns (SilverCashOut.SilverClaim memory)
    {
        return SilverCashOut.SilverClaim(player, silver, silver * 5000, nonce, block.timestamp + 1 hours);
    }

    function sign(uint256 key, SilverCashOut.SilverClaim memory c) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, cash.hashClaim(c));
        return abi.encodePacked(r, s, v);
    }

    function pay(SilverCashOut.SilverClaim memory c) internal {
        cash.claim(c, sign(SIGNER_KEY, c));
    }

    function payReverts(SilverCashOut.SilverClaim memory c, bytes4 err) internal {
        bytes memory sig = sign(SIGNER_KEY, c);
        vm.expectRevert(err);
        cash.claim(c, sig);
    }

    // --- paying out ---

    function test_PaysPlayerWhoeverSubmits() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 2400, 1);
        bytes memory sig = sign(SIGNER_KEY, c);
        vm.expectEmit(address(cash));
        emit CashedOut(ANA, 1, 2400, 12_000_000);
        vm.prank(BEN);
        cash.claim(c, sig);
        assert(usdc.balanceOf(ANA) == 12_000_000); // golden value in SILVER-SPEC.md
        assert(usdc.balanceOf(BEN) == 0);
        assert(usdc.balanceOf(address(cash)) == TREASURY - 12_000_000);
        assert(cash.nonceUsed(ANA, 1));
    }

    function test_DigestMatchesSpecTypehashAndDomain() public view {
        SilverCashOut.SilverClaim memory c = make(ANA, 7, 9);
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("SilverCashOut"),
                keccak256("1"),
                block.chainid,
                address(cash)
            )
        );
        bytes32 typehash = keccak256(
            "SilverClaim(address player,uint256 silverAmount,uint256 usdcMicro,uint256 nonce,uint256 expiry)"
        );
        bytes32 body = keccak256(abi.encode(typehash, ANA, 7, 35_000, 9, c.expiry));
        assert(cash.hashClaim(c) == keccak256(abi.encodePacked(hex"1901", domain, body)));
    }

    // --- refusing bad claims ---

    function test_RevertReplay() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 100, 1);
        pay(c);
        payReverts(c, SilverCashOut.NonceAlreadyUsed.selector);
        c.silverAmount = 200; // same nonce, freshly signed for a different amount
        c.usdcMicro = 1_000_000;
        payReverts(c, SilverCashOut.NonceAlreadyUsed.selector);
        pay(make(BEN, 100, 1)); // nonces are per player
    }

    function test_ExpiryIsInclusive() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 100, 1);
        vm.warp(c.expiry + 1);
        payReverts(c, SilverCashOut.ClaimExpired.selector);
        vm.warp(c.expiry);
        pay(c);
    }

    function test_RevertZeroAmount() public {
        payReverts(make(ANA, 0, 1), SilverCashOut.ZeroAmount.selector);
    }

    function testFuzz_RevertWrongPeg(uint256 silver, uint256 usdcMicro) public {
        silver = 1 + silver % 20_000;
        if (usdcMicro == silver * 5000) usdcMicro++;
        SilverCashOut.SilverClaim memory c = make(ANA, silver, 1);
        c.usdcMicro = usdcMicro;
        payReverts(c, SilverCashOut.PegMismatch.selector);
    }

    function test_RevertWrongSigner() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 100, 1);
        bytes memory sig = sign(OTHER_KEY, c);
        vm.expectRevert(SilverCashOut.InvalidSigner.selector);
        cash.claim(c, sig);
    }

    function test_RevertAnyFieldChangedAfterSigning() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 100, 1);
        bytes memory sig = sign(SIGNER_KEY, c);
        for (uint256 i; i < 4; i++) {
            SilverCashOut.SilverClaim memory t = make(ANA, 100, 1);
            if (i == 0) t.player = BEN;
            if (i == 1) (t.silverAmount, t.usdcMicro) = (101, 505_000);
            if (i == 2) t.nonce++;
            if (i == 3) t.expiry++;
            vm.expectRevert(SilverCashOut.InvalidSigner.selector);
            cash.claim(t, sig);
        }
        cash.claim(c, sig);
    }

    function test_RevertMalformedOrMalleableSignature() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 100, 1);
        vm.expectRevert(abi.encodeWithSelector(ECDSA.ECDSAInvalidSignatureLength.selector, 0));
        cash.claim(c, "");
        vm.expectRevert(ECDSA.ECDSAInvalidSignature.selector);
        cash.claim(c, new bytes(65));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(SIGNER_KEY, cash.hashClaim(c));
        bytes32 highS = bytes32(0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141 - uint256(s));
        vm.expectRevert(abi.encodeWithSelector(ECDSA.ECDSAInvalidSignatureS.selector, highS));
        cash.claim(c, abi.encodePacked(r, highS, v == 27 ? uint8(28) : uint8(27)));
    }

    function test_SignatureIsBoundToContractAndChain() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 100, 1);
        bytes memory sig = sign(SIGNER_KEY, c);
        SilverCashOut twin = new SilverCashOut(usdc, address(this), vm.addr(SIGNER_KEY), GLOBAL_CAP);
        usdc.mint(address(twin), TREASURY);
        vm.expectRevert(SilverCashOut.InvalidSigner.selector);
        twin.claim(c, sig);
        vm.chainId(block.chainid + 1);
        vm.expectRevert(SilverCashOut.InvalidSigner.selector);
        cash.claim(c, sig);
    }

    // --- caps ---

    function test_PlayerDailyCapResetsNextUtcDay() public {
        pay(make(ANA, 19_999, 1));
        payReverts(make(ANA, 2, 2), SilverCashOut.PlayerDailyCapExceeded.selector);
        pay(make(ANA, 1, 3));
        pay(make(BEN, 20_000, 1));
        vm.warp((block.timestamp / 1 days + 1) * 1 days);
        pay(make(ANA, 20_000, 2)); // the refused nonce is still good
    }

    function test_HugeAmountsRevertCleanly() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 20_001, 1);
        payReverts(c, SilverCashOut.PlayerDailyCapExceeded.selector);
        c.silverAmount = type(uint256).max;
        payReverts(c, SilverCashOut.PlayerDailyCapExceeded.selector);
    }

    function test_GlobalCapBoundsAStolenSigner() public {
        pay(make(address(1001), 20_000, 1));
        pay(make(address(1002), 20_000, 1));
        payReverts(make(address(1003), 10_001, 1), SilverCashOut.GlobalDailyCapExceeded.selector);
        pay(make(address(1003), 10_000, 1));
        payReverts(make(address(1004), 1, 1), SilverCashOut.GlobalDailyCapExceeded.selector);
        assert(TREASURY - usdc.balanceOf(address(cash)) == GLOBAL_CAP * 5000);
        cash.setGlobalDailyCap(GLOBAL_CAP + 1);
        pay(make(address(1004), 1, 1));
    }

    // --- failed transfers keep the claim usable ---

    function test_FailedTransferDoesNotBurnClaim() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 100, 1);
        bytes memory sig = sign(SIGNER_KEY, c);
        cash.withdraw(BEN, TREASURY);
        vm.expectRevert();
        cash.claim(c, sig);
        usdc.mint(address(cash), 500_000);
        usdc.setBlocked(ANA, true);
        vm.expectRevert("blocked");
        cash.claim(c, sig);
        assert(!cash.nonceUsed(ANA, 1));
        assert(cash.playerSilverOnDay(ANA, block.timestamp / 1 days) == 0);
        usdc.setBlocked(ANA, false);
        cash.claim(c, sig);
        assert(usdc.balanceOf(ANA) == 500_000);
    }

    // --- admin ---

    function test_PauseStopsClaimsButNotWithdraw() public {
        cash.pause();
        payReverts(make(ANA, 100, 1), Pausable.EnforcedPause.selector);
        cash.withdraw(BEN, 5);
        assert(usdc.balanceOf(BEN) == 5);
        cash.unpause();
        pay(make(ANA, 100, 1));
    }

    function test_RotatingSignerKillsOldClaims() public {
        SilverCashOut.SilverClaim memory c = make(ANA, 100, 1);
        cash.setSigner(vm.addr(OTHER_KEY));
        payReverts(c, SilverCashOut.InvalidSigner.selector);
        cash.claim(c, sign(OTHER_KEY, c));
    }

    function test_OnlyOwnerAdmin() public {
        bytes[5] memory calls = [
            abi.encodeCall(cash.setSigner, (BEN)),
            abi.encodeCall(cash.setGlobalDailyCap, (1)),
            abi.encodeCall(cash.pause, ()),
            abi.encodeCall(cash.unpause, ()),
            abi.encodeCall(cash.withdraw, (BEN, 1))
        ];
        for (uint256 i; i < calls.length; i++) {
            vm.prank(BEN);
            (bool ok, bytes memory err) = address(cash).call(calls[i]);
            assert(!ok);
            assert(
                keccak256(err) == keccak256(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, BEN))
            );
        }
    }

    function test_OwnershipIsTwoStepAndCannotBeRenounced() public {
        cash.transferOwnership(BEN);
        assert(cash.owner() == address(this));
        vm.prank(BEN);
        cash.acceptOwnership();
        assert(cash.owner() == BEN);
        vm.prank(BEN);
        vm.expectRevert(SilverCashOut.RenounceDisabled.selector);
        cash.renounceOwnership();
    }

    function test_RevertBadConfig() public {
        address signer = vm.addr(SIGNER_KEY);
        vm.expectRevert(SilverCashOut.ZeroAddress.selector);
        new SilverCashOut(IERC20(address(0)), address(this), signer, 1);
        vm.expectRevert(SilverCashOut.ZeroAddress.selector);
        new SilverCashOut(usdc, address(this), address(0), 1);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableInvalidOwner.selector, address(0)));
        new SilverCashOut(usdc, address(0), signer, 1);
        EighteenDecimals eighteen = new EighteenDecimals();
        vm.expectRevert(SilverCashOut.NotSixDecimals.selector);
        new SilverCashOut(eighteen, address(this), signer, 1);
        vm.expectRevert(SilverCashOut.ZeroAddress.selector);
        cash.setSigner(address(0));
        vm.expectRevert(SilverCashOut.ZeroAddress.selector);
        cash.withdraw(address(0), 1);
    }
}

/// @dev Fires random signed claims, valid or not, and keeps its own books.
contract CashOutHandler {
    uint256 constant KEY = 0xA11CE;
    SilverCashOut public immutable cash;
    uint256 public paidSilver;
    uint256 public payouts;
    uint256 now_ = 1_800_000_000;
    mapping(address => mapping(uint256 => uint256)) public timesPaid;

    constructor(SilverCashOut cash_) {
        cash = cash_;
    }

    function claim(uint256 who, uint256 silver, uint256 nonce, uint256 wait) external {
        now_ += wait % 6 hours;
        vm.warp(now_);
        address player = address(uint160(1000 + who % 4));
        silver %= 22_000;
        nonce %= 24;
        SilverCashOut.SilverClaim memory c = SilverCashOut.SilverClaim(player, silver, silver * 5000, nonce, now_ + 1);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(KEY, cash.hashClaim(c));
        try cash.claim(c, abi.encodePacked(r, s, v)) {
            paidSilver += silver;
            payouts++;
            timesPaid[player][nonce]++;
        } catch {}
    }
}

contract SilverCashOutInvariant {
    uint256 constant TREASURY = 1_000_000e6;
    MockUSDC usdc;
    SilverCashOut cash;
    CashOutHandler handler;

    function setUp() public {
        vm.warp(1_800_000_000);
        usdc = new MockUSDC();
        cash = new SilverCashOut(usdc, address(this), vm.addr(0xA11CE), 50_000);
        usdc.mint(address(cash), TREASURY);
        handler = new CashOutHandler(cash);
    }

    function targetContracts() public view returns (address[] memory targets) {
        targets = new address[](1);
        targets[0] = address(handler);
    }

    function invariant_TreasuryFallsByExactlyThePeg() public view {
        assert(TREASURY - usdc.balanceOf(address(cash)) == handler.paidSilver() * 5000);
    }

    function invariant_CapsHoldAndNoncesPayOnce() public view {
        uint256 day = block.timestamp / 1 days;
        assert(cash.globalSilverOnDay(day) <= 50_000);
        for (uint160 i = 1000; i < 1004; i++) {
            assert(cash.playerSilverOnDay(address(i), day) <= 20_000);
            for (uint256 n; n < 24; n++) {
                assert(handler.timesPaid(address(i), n) <= 1);
            }
        }
    }
}
