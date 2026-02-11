// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;
 
import {Test} from "forge-std/Test.sol";
import {SeiNFT} from "../src/SeiNFT.sol";
import "forge-std/console.sol"; // <-- Import this

 
contract SeiNFTTest is Test {
    SeiNFT public nft;
    address public owner;
    address public user1;
    string public baseURI = "https://drive.google.com/file/d/1UJFX4p1IYE7p77H5trzfjjHuOXuK1-av/view?usp=drive_link";
 
    receive() external payable {}

    function setUp() public {
        owner = address(this);
        user1 = address(0x1);
        nft = new SeiNFT(owner, baseURI);
    }
 
    function test_SafeMint() public {
        uint256 tokenId = nft.safeMint(user1, "1.json");
        assertEq(nft.ownerOf(tokenId), user1);
        assertEq(nft.tokenURI(tokenId), string(abi.encodePacked(baseURI, "1.json")));
    }
 
    function test_PublicMint() public {
        vm.deal(user1, 1 ether);
        vm.prank(user1);
        uint256 tokenId = nft.publicMint{value: 0.01 ether}("2.json");
        assertEq(nft.ownerOf(tokenId), user1);
    }
 
    function test_PublicMintInsufficientPayment() public {
        vm.deal(user1, 0.00005 ether);
        vm.prank(user1);
        vm.expectRevert("Insufficient payment");
        nft.publicMint{value: 0.00005 ether}("3.json");
    }
 
    function test_TotalSupply() public {
        assertEq(nft.totalSupply(), 0);
        nft.safeMint(user1, "1.json");
        assertEq(nft.totalSupply(), 1);
    }
 
    function test_Withdraw() public {
        console.log("Contract balance before mint:", address(nft).balance);
        vm.deal(user1, 1 ether);
        vm.prank(user1);
        nft.publicMint{value: 0.0001 ether}("1.json");
 
        uint256 contractBalance = address(nft).balance;
        assertEq(contractBalance, 0.0001 ether);

        console.log("Contract balance after mint:", address(nft).balance);
 
        nft.withdraw();
        assertEq(address(nft).balance, 0);
    }
}