// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;
 
import {Script} from "forge-std/Script.sol";
import {SeiNFT} from "../src/SeiNFT.sol";
 
contract DeploySeiNFT is Script {
    function run() external returns (SeiNFT) {
        string memory baseURI = "https://drive.google.com/file/d/1UJFX4p1IYE7p77H5trzfjjHuOXuK1-av/view?usp=drive_link";
 
        vm.startBroadcast();
        SeiNFT nft = new SeiNFT(msg.sender, baseURI);
        vm.stopBroadcast();
 
        return nft;
    }
}