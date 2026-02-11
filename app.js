// Configuration
const CONFIG = {
    // UPDATE THIS WITH YOUR DEPLOYED CONTRACT ADDRESS
    CONTRACT_ADDRESS: "0xYourDeployedContractAddressHere",
    CONTRACT_ABI: [
        "function name() view returns (string)",
        "function symbol() view returns (string)",
        "function totalSupply() view returns (uint256)",
        "function ownerOf(uint256 tokenId) view returns (address)",
        "function tokenURI(uint256 tokenId) view returns (string)",
        "function publicMint(string memory uri) payable returns (uint256)",
        "function withdraw() public",
        "function owner() view returns (address)",
        "function safeMint(address to, string memory uri) returns (uint256)",
        "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"
    ],
    SEI_TESTNET: {
        chainId: "0x530", // 1328 in decimal
        chainName: "SEI Testnet",
        nativeCurrency: {
            name: "SEI",
            symbol: "SEI",
            decimals: 18
        },
        rpcUrls: ["https://evm-rpc-atlantic-2.sei-apis.com"],
        blockExplorerUrls: ["https://atlantic-2.sei.explorers.guru/"]
    },
    MINT_PRICE: "0.0001" // SEI
};

// Global Variables
let provider;
let signer;
let contract;
let userAddress;
let isOwner = false;

// DOM Elements
const connectWalletBtn = document.getElementById('connectWalletBtn');
const walletInfo = document.getElementById('walletInfo');
const walletAddress = document.getElementById('walletAddress');
const walletBalance = document.getElementById('walletBalance');
const publicMintBtn = document.getElementById('publicMintBtn');
const withdrawBtn = document.getElementById('withdrawBtn');
const mintStatus = document.getElementById('mintStatus');
const tokenURIInput = document.getElementById('tokenURI');
const totalSupplyEl = document.getElementById('totalSupply');
const contractAddressEl = document.getElementById('contractAddress');
const contractOwnerEl = document.getElementById('contractOwner');
const nftGallery = document.getElementById('nftGallery');
const loadingModal = document.getElementById('loadingModal');
const loadingText = document.getElementById('loadingText');
const viewOnExplorer = document.getElementById('viewOnExplorer');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Check if MetaMask is installed
    if (typeof window.ethereum === 'undefined') {
        showError('Please install MetaMask to use this dApp!');
        connectWalletBtn.disabled = true;
        connectWalletBtn.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Install MetaMask';
        return;
    }
    
    // Check if already connected
    checkConnection();
    
    // Update contract address display
    contractAddressEl.textContent = CONFIG.CONTRACT_ADDRESS || "Not Deployed";
    
    // Setup explorer link
    if (CONFIG.CONTRACT_ADDRESS && CONFIG.CONTRACT_ADDRESS !== "0xYourDeployedContractAddressHere") {
        viewOnExplorer.href = `https://atlantic-2.sei.explorers.guru/address/${CONFIG.CONTRACT_ADDRESS}`;
    }
});

// Connect Wallet
connectWalletBtn.addEventListener('click', async () => {
    try {
        await switchToSeiNetwork();
        await connectWallet();
        await initializeApp();
    } catch (error) {
        showError(`Connection failed: ${error.message}`);
    }
});

// Mint NFT
publicMintBtn.addEventListener('click', async () => {
    const uri = tokenURIInput.value.trim();
    if (!uri) {
        showError('Please enter a valid Token URI');
        return;
    }
    
    try {
        showLoading('Minting NFT...');
        
        const tx = await contract.publicMint(uri, {
            value: ethers.utils.parseEther(CONFIG.MINT_PRICE)
        });
        
        showLoading('Waiting for transaction confirmation...');
        await tx.wait();
        
        showSuccess('NFT minted successfully!');
        await loadNFTs();
        await updateStats();
    } catch (error) {
        showError(`Mint failed: ${error.message}`);
    } finally {
        hideLoading();
    }
});

// Withdraw Funds (Owner only)
withdrawBtn.addEventListener('click', async () => {
    try {
        showLoading('Withdrawing funds...');
        
        const tx = await contract.withdraw();
        await tx.wait();
        
        showSuccess('Funds withdrawn successfully!');
    } catch (error) {
        showError(`Withdraw failed: ${error.message}`);
    } finally {
        hideLoading();
    }
});

// Functions
async function switchToSeiNetwork() {
    try {
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: CONFIG.SEI_TESTNET.chainId }]
        });
    } catch (switchError) {
        // If network not added, add it
        if (switchError.code === 4902) {
            await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [CONFIG.SEI_TESTNET]
            });
        } else {
            throw switchError;
        }
    }
}

async function connectWallet() {
    const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
    });
    
    userAddress = accounts[0];
    provider = new ethers.providers.Web3Provider(window.ethereum);
    signer = provider.getSigner();
    
    // Initialize contract
    if (CONFIG.CONTRACT_ADDRESS && CONFIG.CONTRACT_ADDRESS !== "0xYourDeployedContractAddressHere") {
        contract = new ethers.Contract(CONFIG.CONTRACT_ADDRESS, CONFIG.CONTRACT_ABI, signer);
    }
}

async function checkConnection() {
    if (window.ethereum.selectedAddress) {
        await connectWallet();
        await initializeApp();
    }
}

async function initializeApp() {
    // Update UI
    connectWalletBtn.style.display = 'none';
    walletInfo.style.display = 'flex';
    walletAddress.textContent = `${userAddress.substring(0, 6)}...${userAddress.substring(38)}`;
    
    // Update balance
    await updateBalance();
    
    // Initialize contract if address is set
    if (CONFIG.CONTRACT_ADDRESS && CONFIG.CONTRACT_ADDRESS !== "0xYourDeployedContractAddressHere") {
        await loadContract();
        await updateStats();
        await loadNFTs();
        
        // Enable buttons
        publicMintBtn.disabled = false;
        
        // Check if user is owner
        const contractOwner = await contract.owner();
        isOwner = contractOwner.toLowerCase() === userAddress.toLowerCase();
        
        if (isOwner) {
            withdrawBtn.disabled = false;
            withdrawBtn.innerHTML = '<i class="fas fa-download"></i><span>Withdraw Funds</span>';
        }
    }
}

async function loadContract() {
    if (!contract) return;
    
    try {
        const name = await contract.name();
        const symbol = await contract.symbol();
        document.title = `${name} - ${symbol}`;
    } catch (error) {
        console.warn('Could not load contract details:', error.message);
    }
}

async function updateStats() {
    if (!contract) return;
    
    try {
        const supply = await contract.totalSupply();
        totalSupplyEl.textContent = supply.toString();
        
        const owner = await contract.owner();
        contractOwnerEl.textContent = `${owner.substring(0, 6)}...${owner.substring(38)}`;
    } catch (error) {
        console.error('Error updating stats:', error);
    }
}

async function updateBalance() {
    if (!provider || !userAddress) return;
    
    try {
        const balance = await provider.getBalance(userAddress);
        const formatted = ethers.utils.formatEther(balance);
        walletBalance.textContent = `${parseFloat(formatted).toFixed(4)} SEI`;
    } catch (error) {
        console.error('Error updating balance:', error);
    }
}

async function loadNFTs() {
    if (!contract) return;
    
    try {
        const totalSupply = await contract.totalSupply();
        
        if (totalSupply.eq(0)) {
            nftGallery.innerHTML = `
                <div class="empty-gallery">
                    <i class="fas fa-image"></i>
                    <p>No NFTs minted yet. Be the first to mint!</p>
                </div>
            `;
            return;
        }
        
        let galleryHTML = '';
        
        // Load last 10 NFTs
        const count = Math.min(totalSupply.toNumber(), 10);
        
        for (let i = 0; i < count; i++) {
            try {
                const tokenId = i;
                const owner = await contract.ownerOf(tokenId);
                const tokenURI = await contract.tokenURI(tokenId);
                
                galleryHTML += `
                    <div class="nft-card">
                        <img src="${extractImageFromURI(tokenURI)}" alt="NFT ${tokenId}" class="nft-image" onerror="this.src='https://placehold.co/400x300/6366f1/ffffff?text=NFT+${tokenId}'">
                        <div class="nft-info">
                            <h4>Sei NFT #${tokenId}</h4>
                            <div class="nft-id">Token ID: ${tokenId}</div>
                            <div class="nft-owner">
                                Owner: ${owner.substring(0, 8)}...${owner.substring(36)}
                            </div>
                        </div>
                    </div>
                `;
            } catch (error) {
                console.error(`Error loading NFT ${i}:`, error);
            }
        }
        
        nftGallery.innerHTML = galleryHTML;
    } catch (error) {
        console.error('Error loading NFTs:', error);
        nftGallery.innerHTML = `
            <div class="empty-gallery">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Error loading NFTs</p>
            </div>
        `;
    }
}

function extractImageFromURI(uri) {
    // Simple image extractor - you might need to adjust this
    if (uri.includes('drive.google.com')) {
        // Convert Google Drive link to direct image
        const match = uri.match(/\/d\/(.+?)\//);
        if (match) {
            return `https://drive.google.com/uc?export=view&id=${match[1]}`;
        }
    }
    return uri;
}

// UI Helpers
function showLoading(message) {
    loadingText.textContent = message;
    loadingModal.style.display = 'flex';
}

function hideLoading() {
    loadingModal.style.display = 'none';
}

function showSuccess(message) {
    mintStatus.textContent = message;
    mintStatus.className = 'status-message success';
    setTimeout(() => {
        mintStatus.style.display = 'none';
    }, 5000);
}

function showError(message) {
    mintStatus.textContent = message;
    mintStatus.className = 'status-message error';
    setTimeout(() => {
        mintStatus.style.display = 'none';
    }, 5000);
}

function copyToClipboard(elementId) {
    const element = document.getElementById(elementId);
    const text = element.textContent;
    
    navigator.clipboard.writeText(text).then(() => {
        const btn = element.nextElementSibling;
        const originalHTML = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-check"></i>';
        setTimeout(() => {
            btn.innerHTML = originalHTML;
        }, 2000);
    });
}

// Listen for account changes
window.ethereum.on('accountsChanged', (accounts) => {
    if (accounts.length === 0) {
        // User disconnected
        location.reload();
    } else {
        // Account changed
        location.reload();
    }
});

// Listen for chain changes
window.ethereum.on('chainChanged', () => {
    location.reload();
});

// Update balance periodically
setInterval(() => {
    if (userAddress) {
        updateBalance();
    }
}, 30000);