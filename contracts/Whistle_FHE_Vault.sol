pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract WhistleFHEVault is ZamaEthereumConfig {
    
    // Define the structure for whistleblower data
    struct WhistleblowerData {
        string encryptedEvidence;      
        euint32 encryptedKeywords;     
        uint256 submissionTimestamp;   
        address submitter;            
        bool isDecrypted;             
        uint32 decryptedKeywords;     
        uint256 voteCount;            
        bool isPublished;             
    }
    
    // Mapping to store whistleblower data by ID
    mapping(string => WhistleblowerData) public whistleblowerData;
    
    // Array to store all whistleblower IDs
    string[] public whistleblowerIds;
    
    // Events for key operations
    event EvidenceSubmitted(string indexed id, address indexed submitter);
    event KeywordsDecrypted(string indexed id, uint32 decryptedKeywords);
    event VoteCast(string indexed id, address indexed voter);
    event EvidencePublished(string indexed id);
    
    // Constructor to initialize the contract
    constructor() ZamaEthereumConfig() {
    }
    
    // Function to submit encrypted evidence
    function submitEvidence(
        string calldata id,
        string calldata encryptedEvidence,
        externalEuint32 encryptedKeywords,
        bytes calldata inputProof
    ) external {
        require(bytes(whistleblowerData[id].encryptedEvidence).length == 0, "Evidence already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedKeywords, inputProof)), "Invalid encrypted keywords");
        
        whistleblowerData[id] = WhistleblowerData({
            encryptedEvidence: encryptedEvidence,
            encryptedKeywords: FHE.fromExternal(encryptedKeywords, inputProof),
            submissionTimestamp: block.timestamp,
            submitter: msg.sender,
            isDecrypted: false,
            decryptedKeywords: 0,
            voteCount: 0,
            isPublished: false
        });
        
        FHE.allowThis(whistleblowerData[id].encryptedKeywords);
        FHE.makePubliclyDecryptable(whistleblowerData[id].encryptedKeywords);
        
        whistleblowerIds.push(id);
        
        emit EvidenceSubmitted(id, msg.sender);
    }
    
    // Function to decrypt keywords
    function decryptKeywords(
        string calldata id, 
        bytes memory abiEncodedClearKeywords,
        bytes memory decryptionProof
    ) external {
        require(bytes(whistleblowerData[id].encryptedEvidence).length > 0, "Evidence does not exist");
        require(!whistleblowerData[id].isDecrypted, "Keywords already decrypted");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(whistleblowerData[id].encryptedKeywords);
        
        FHE.checkSignatures(cts, abiEncodedClearKeywords, decryptionProof);
        
        uint32 decodedKeywords = abi.decode(abiEncodedClearKeywords, (uint32));
        
        whistleblowerData[id].decryptedKeywords = decodedKeywords;
        whistleblowerData[id].isDecrypted = true;
        
        emit KeywordsDecrypted(id, decodedKeywords);
    }
    
    // Function to cast a vote for evidence disclosure
    function castVote(string calldata id) external {
        require(bytes(whistleblowerData[id].encryptedEvidence).length > 0, "Evidence does not exist");
        require(whistleblowerData[id].isDecrypted, "Keywords not decrypted yet");
        require(!whistleblowerData[id].isPublished, "Evidence already published");
        
        whistleblowerData[id].voteCount++;
        
        emit VoteCast(id, msg.sender);
    }
    
    // Function to publish evidence if vote threshold is met
    function publishEvidence(string calldata id, uint256 voteThreshold) external {
        require(bytes(whistleblowerData[id].encryptedEvidence).length > 0, "Evidence does not exist");
        require(whistleblowerData[id].isDecrypted, "Keywords not decrypted yet");
        require(!whistleblowerData[id].isPublished, "Evidence already published");
        require(whistleblowerData[id].voteCount >= voteThreshold, "Vote threshold not met");
        
        whistleblowerData[id].isPublished = true;
        
        emit EvidencePublished(id);
    }
    
    // Function to retrieve encrypted evidence
    function getEncryptedEvidence(string calldata id) external view returns (string memory) {
        require(bytes(whistleblowerData[id].encryptedEvidence).length > 0, "Evidence does not exist");
        return whistleblowerData[id].encryptedEvidence;
    }
    
    // Function to retrieve whistleblower data
    function getWhistleblowerData(string calldata id) external view returns (
        string memory encryptedEvidence,
        uint256 submissionTimestamp,
        address submitter,
        bool isDecrypted,
        uint32 decryptedKeywords,
        uint256 voteCount,
        bool isPublished
    ) {
        require(bytes(whistleblowerData[id].encryptedEvidence).length > 0, "Evidence does not exist");
        WhistleblowerData storage data = whistleblowerData[id];
        
        return (
            data.encryptedEvidence,
            data.submissionTimestamp,
            data.submitter,
            data.isDecrypted,
            data.decryptedKeywords,
            data.voteCount,
            data.isPublished
        );
    }
    
    // Function to retrieve all whistleblower IDs
    function getAllWhistleblowerIds() external view returns (string[] memory) {
        return whistleblowerIds;
    }
    
    // Function to check if the contract is available
    function isAvailable() public pure returns (bool) {
        return true;
    }
}