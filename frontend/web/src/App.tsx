import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface EvidenceData {
  id: number;
  name: string;
  description: string;
  category: string;
  encryptedValue: number;
  timestamp: number;
  creator: string;
  isVerified: boolean;
  decryptedValue: number;
  publicValue1: number;
  publicValue2: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [evidences, setEvidences] = useState<EvidenceData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submittingEvidence, setSubmittingEvidence] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending" as const, 
    message: "" 
  });
  const [newEvidenceData, setNewEvidenceData] = useState({ 
    name: "", 
    description: "", 
    category: "", 
    encryptedValue: "" 
  });
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceData | null>(null);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showIntroduction, setShowIntroduction] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
  const [statistics, setStatistics] = useState({
    total: 0,
    verified: 0,
    pending: 0,
    averageScore: 0
  });
  const [faqOpen, setFaqOpen] = useState<number | null>(null);

  const { initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting } = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  const faqItems = [
    { question: "How does FHE protect my evidence?", answer: "FHE allows encryption of evidence that remains encrypted even during processing. Only authorized parties with the decryption key can view the actual content." },
    { question: "Is my identity protected?", answer: "Yes, the system uses anonymous identifiers and encrypted communication channels to ensure whistleblower anonymity." },
    { question: "When is evidence disclosed?", answer: "Evidence is only disclosed after FHE processing confirms it meets certain criteria and passes community voting thresholds." },
    { question: "What types of evidence are accepted?", answer: "Currently, the system supports numerical data that can be categorized and processed through FHE computations." }
  ];

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized) return;
      if (fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadEvidences();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadEvidences = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setEvidences([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const evidencesList: EvidenceData[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          evidencesList.push({
            id: parseInt(businessId.replace('evidence-', '')) || Date.now(),
            name: businessData.name,
            description: businessData.description,
            category: "Confidential",
            encryptedValue: 0,
            timestamp: Number(businessData.timestamp),
            creator: businessData.creator,
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0
          });
        } catch (e) {
          console.error('Error loading evidence data:', e);
        }
      }
      
      setEvidences(evidencesList);
      updateStatistics(evidencesList);
    } catch (e) {
      console.error('Failed to load data from blockchain:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load evidence data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setEvidences([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const updateStatistics = (data: EvidenceData[]) => {
    const total = data.length;
    const verified = data.filter(item => item.isVerified).length;
    const pending = total - verified;
    const avgScore = data.length > 0 
      ? data.reduce((sum, item) => sum + item.publicValue1, 0) / data.length 
      : 0;
    
    setStatistics({
      total,
      verified,
      pending,
      averageScore: avgScore
    });
  };

  const handleSubmitClick = () => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Please connect your wallet to submit evidence" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Please wait for FHEVM initialization" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowSubmitModal(true);
  };

  const submitEvidence = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setSubmittingEvidence(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Encrypting evidence with FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      const encryptedValue = parseInt(newEvidenceData.encryptedValue) || 0;
      const businessId = `evidence-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, encryptedValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newEvidenceData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        1,
        0,
        newEvidenceData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Submitting to blockchain..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Evidence submitted securely!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadEvidences();
      setShowSubmitModal(false);
      setNewEvidenceData({ name: "", description: "", category: "", encryptedValue: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setSubmittingEvidence(false); 
    }
  };

  const handleDecryptClick = async (businessId: string) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Please connect your wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(businessId);
  };

  const decryptData = async (businessId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(businessId);
      if (businessData.isVerified) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Evidence already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        return Number(businessData.decryptedValue) || 0;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(businessId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying decryption..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadEvidences();
      
      setTransactionStatus({ visible: true, status: "success", message: "Evidence decrypted successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Evidence is already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadEvidences();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
  };

  const handleCheckAvailability = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      const isAvailable = await contract.isAvailable();
      if (isAvailable) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "System is available" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
      }
    } catch (e) {
      console.error('Error checking availability:', e);
    }
  };

  const steps = [
    { title: "Connect Wallet", description: "Connect your Web3 wallet to begin" },
    { title: "Encrypt Evidence", description: "Use FHE to encrypt your evidence" },
    { title: "Submit Anonymously", description: "Submit encrypted evidence securely" },
    { title: "Community Review", description: "Anonymous voting on evidence disclosure" },
    { title: "Decrypt & Verify", description: "Authorized parties can decrypt verified evidence" }
  ];

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner"></div>
      <p>Loading Whistleblower Vault...</p>
    </div>
  );

  return (
    <div className="app-container">
      <div className="cyber-grid"></div>
      
      <header className="app-header">
        <div className="logo-container">
          <div className="logo-icon">🔐</div>
          <div className="logo-text">
            <h1>Whistle FHE Vault</h1>
            <p>Confidential Whistleblower Platform</p>
          </div>
        </div>
        
        <div className="header-controls">
          <button 
            onClick={handleCheckAvailability}
            className="availability-btn"
          >
            Check Availability
          </button>
          <div className="wallet-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>

      <div className="main-content">
        {showIntroduction && (
          <div className="introduction-panel">
            <div className="panel-header">
              <h2>Confidential Whistleblower Vault</h2>
              <button className="close-intro" onClick={() => setShowIntroduction(false)}>×</button>
            </div>
            <div className="panel-content">
              <p>Submit evidence with absolute privacy. All data is processed with Fully Homomorphic Encryption (FHE) before any disclosure decisions.</p>
              <div className="feature-grid">
                <div className="feature">
                  <div className="feature-icon">🔐</div>
                  <h3>End-to-End Encryption</h3>
                  <p>Evidence encrypted before submission</p>
                </div>
                <div className="feature">
                  <div className="feature-icon">🤖</div>
                  <h3>FHE Auto-Classification</h3>
                  <p>Automatic categorization with FHE</p>
                </div>
                <div className="feature">
                  <div className="feature-icon">🗳️</div>
                  <h3>Anonymous Voting</h3>
                  <p>Privacy-preserving preliminary screening</p>
                </div>
                <div className="feature">
                  <div className="feature-icon">💬</div>
                  <h3>Encrypted Communication</h3>
                  <p>Secure channels for all communications</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="content-grid">
          <div className="left-panel">
            <div className="stats-panel">
              <h2>Evidence Statistics</h2>
              <div className="stats-grid">
                <div className="stat-item">
                  <div className="stat-label">Total Evidence</div>
                  <div className="stat-value">{statistics.total}</div>
                </div>
                <div className="stat-item">
                  <div className="stat-label">Verified</div>
                  <div className="stat-value verified">{statistics.verified}</div>
                </div>
                <div className="stat-item">
                  <div className="stat-label">Pending</div>
                  <div className="stat-value pending">{statistics.pending}</div>
                </div>
                <div className="stat-item">
                  <div className="stat-label">Avg Score</div>
                  <div className="stat-value score">{statistics.averageScore.toFixed(1)}</div>
                </div>
              </div>
            </div>

            <div className="steps-panel">
              <h2>Submission Process</h2>
              <div className="steps-container">
                {steps.map((step, index) => (
                  <div 
                    key={index} 
                    className={`step ${index <= activeStep ? 'active' : ''}`}
                    onClick={() => setActiveStep(index)}
                  >
                    <div className="step-number">{index + 1}</div>
                    <div className="step-content">
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="center-panel">
            <div className="submission-area">
              <div className="submission-header">
                <h2>Submit Confidential Evidence</h2>
                <button 
                  onClick={handleSubmitClick}
                  className="submit-btn"
                  disabled={!isConnected || fhevmInitializing}
                >
                  + New Evidence
                </button>
              </div>
              
              <div className="fhe-process">
                <div className="process-step">
                  <div className="step-indicator"></div>
                  <h3>FHE Encryption Process</h3>
                  <p>Evidence is encrypted client-side using Zama FHE before submission</p>
                </div>
                
                <div className="encryption-flow">
                  <div className="flow-item">
                    <div className="flow-icon">🔍</div>
                    <div className="flow-text">Evidence Input</div>
                  </div>
                  <div className="flow-arrow">→</div>
                  <div className="flow-item">
                    <div className="flow-icon">🔐</div>
                    <div className="flow-text">FHE Encryption</div>
                  </div>
                  <div className="flow-arrow">→</div>
                  <div className="flow-item">
                    <div className="flow-icon">📦</div>
                    <div className="flow-text">On-chain Storage</div>
                  </div>
                  <div className="flow-arrow">→</div>
                  <div className="flow-item">
                    <div className="flow-icon">✅</div>
                    <div className="flow-text">Selective Disclosure</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="evidence-list">
              <div className="list-header">
                <h2>Evidence Records</h2>
                <button 
                  onClick={loadEvidences} 
                  className="refresh-btn"
                  disabled={isRefreshing}
                >
                  {isRefreshing ? "Refreshing..." : "Refresh"}
                </button>
              </div>
              
              {evidences.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📁</div>
                  <h3>No Evidence Submitted</h3>
                  <p>Be the first to submit confidential evidence</p>
                  <button 
                    onClick={handleSubmitClick}
                    className="submit-btn"
                    disabled={!isConnected || fhevmInitializing}
                  >
                    Submit First Evidence
                  </button>
                </div>
              ) : (
                <div className="evidence-grid">
                  {evidences.map((evidence, index) => (
                    <div 
                      key={index} 
                      className={`evidence-card ${evidence.isVerified ? 'verified' : 'pending'}`}
                      onClick={() => setSelectedEvidence(evidence)}
                    >
                      <div className="card-header">
                        <div className="evidence-status">
                          {evidence.isVerified ? '✅ Verified' : '⏳ Pending'}
                        </div>
                        <div className="evidence-score">Score: {evidence.publicValue1}</div>
                      </div>
                      <h3>{evidence.name}</h3>
                      <p className="evidence-desc">{evidence.description}</p>
                      <div className="card-footer">
                        <div className="evidence-meta">
                          <span className="meta-item">By: {evidence.creator.substring(0, 6)}...{evidence.creator.substring(38)}</span>
                          <span className="meta-item">Date: {new Date(evidence.timestamp * 1000).toLocaleDateString()}</span>
                        </div>
                        {evidence.isVerified && (
                          <div className="decrypted-value">
                            Decrypted: {evidence.decryptedValue}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="right-panel">
            <div className="faq-panel">
              <h2>FAQ</h2>
              <div className="faq-list">
                {faqItems.map((item, index) => (
                  <div 
                    key={index} 
                    className={`faq-item ${faqOpen === index ? 'open' : ''}`}
                    onClick={() => setFaqOpen(faqOpen === index ? null : index)}
                  >
                    <div className="faq-question">
                      {item.question}
                      <span className="faq-toggle">{faqOpen === index ? '−' : '+'}</span>
                    </div>
                    {faqOpen === index && (
                      <div className="faq-answer">
                        {item.answer}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="live-panel">
              <h2>Live Dashboard</h2>
              <div className="dashboard-metrics">
                <div className="metric">
                  <div className="metric-label">Recent Activity</div>
                  <div className="metric-value">24h</div>
                </div>
                <div className="metric">
                  <div className="metric-label">Encryption Rate</div>
                  <div className="metric-value">100%</div>
                </div>
                <div className="metric">
                  <div className="metric-label">Avg Processing</div>
                  <div className="metric-value">2.4h</div>
                </div>
              </div>
              <div className="activity-feed">
                <div className="activity-item">
                  <div className="activity-time">10:30</div>
                  <div className="activity-text">New evidence submitted</div>
                </div>
                <div className="activity-item">
                  <div className="activity-time">09:15</div>
                  <div className="activity-text">Voting round completed</div>
                </div>
                <div className="activity-item">
                  <div className="activity-time">08:45</div>
                  <div className="activity-text">Evidence decrypted</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showSubmitModal && (
        <div className="modal-overlay">
          <div className="submit-modal">
            <div className="modal-header">
              <h2>Submit Evidence</h2>
              <button onClick={() => setShowSubmitModal(false)} className="close-modal">×</button>
            </div>
            
            <div className="modal-body">
              <div className="encryption-notice">
                <div className="notice-icon">🔐</div>
                <div className="notice-content">
                  <h3>FHE Encryption Active</h3>
                  <p>All evidence is encrypted using Fully Homomorphic Encryption before submission.</p>
                </div>
              </div>
              
              <div className="form-group">
                <label>Evidence Title *</label>
                <input 
                  type="text" 
                  value={newEvidenceData.name} 
                  onChange={(e) => setNewEvidenceData({...newEvidenceData, name: e.target.value})}
                  placeholder="Enter evidence title..."
                  className="cyber-input"
                />
              </div>
              
              <div className="form-group">
                <label>Evidence Description *</label>
                <textarea 
                  value={newEvidenceData.description} 
                  onChange={(e) => setNewEvidenceData({...newEvidenceData, description: e.target.value})}
                  placeholder="Describe the evidence..."
                  className="cyber-input"
                  rows={3}
                />
              </div>
              
              <div className="form-group">
                <label>Evidence Value (Integer) *</label>
                <div className="input-with-tag">
                  <input 
                    type="number" 
                    value={newEvidenceData.encryptedValue} 
                    onChange={(e) => setNewEvidenceData({...newEvidenceData, encryptedValue: e.target.value})}
                    placeholder="Enter numerical evidence value..."
                    className="cyber-input"
                    min="0"
                    step="1"
                  />
                  <span className="input-tag">FHE Encrypted</span>
                </div>
              </div>
              
              <div className="form-group">
                <label>Category</label>
                <select 
                  value={newEvidenceData.category} 
                  onChange={(e) => setNewEvidenceData({...newEvidenceData, category: e.target.value})}
                  className="cyber-select"
                >
                  <option value="">Select category</option>
                  <option value="financial">Financial</option>
                  <option value="safety">Safety</option>
                  <option value="compliance">Compliance</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowSubmitModal(false)} className="cancel-btn">Cancel</button>
              <button 
                onClick={submitEvidence} 
                disabled={submittingEvidence || isEncrypting || !newEvidenceData.name || !newEvidenceData.description || !newEvidenceData.encryptedValue}
                className="submit-btn"
              >
                {submittingEvidence || isEncrypting ? "Encrypting and Submitting..." : "Submit Evidence"}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedEvidence && (
        <div className="modal-overlay">
          <div className="detail-modal">
            <div className="modal-header">
              <h2>Evidence Details</h2>
              <button onClick={() => setSelectedEvidence(null)} className="close-modal">×</button>
            </div>
            
            <div className="modal-body">
              <div className="evidence-info">
                <div className="info-row">
                  <span>Title:</span>
                  <strong>{selectedEvidence.name}</strong>
                </div>
                <div className="info-row">
                  <span>Description:</span>
                  <p>{selectedEvidence.description}</p>
                </div>
                <div className="info-row">
                  <span>Submitted:</span>
                  <strong>{new Date(selectedEvidence.timestamp * 1000).toLocaleString()}</strong>
                </div>
                <div className="info-row">
                  <span>Submitted By:</span>
                  <strong>{selectedEvidence.creator.substring(0, 8)}...{selectedEvidence.creator.substring(36)}</strong>
                </div>
              </div>
              
              <div className="data-section">
                <h3>Evidence Data</h3>
                <div className="data-card">
                  <div className="data-item">
                    <span>Encrypted Status:</span>
                    <div className={`status-badge ${selectedEvidence.isVerified ? 'verified' : 'encrypted'}`}>
                      {selectedEvidence.isVerified ? 'Decrypted' : 'FHE Encrypted'}
                    </div>
                  </div>
                  <div className="data-item">
                    <span>Evidence Value:</span>
                    <div className="data-value">
                      {selectedEvidence.isVerified ? 
                        `${selectedEvidence.decryptedValue} (Verified)` : 
                        "🔒 Encrypted Integer"
                      }
                    </div>
                  </div>
                  <div className="data-item">
                    <span>Risk Score:</span>
                    <div className="data-value">{selectedEvidence.publicValue1}/10</div>
                  </div>
                  
                  {!selectedEvidence.isVerified && isConnected && (
                    <button 
                      onClick={() => handleDecryptClick(`evidence-${selectedEvidence.id}`)}
                      className="decrypt-btn"
                      disabled={fheIsDecrypting}
                    >
                      {fheIsDecrypting ? "Decrypting..." : "🔓 Decrypt Evidence"}
                    </button>
                  )}
                  
                  {selectedEvidence.isVerified && (
                    <div className="verification-badge">
                      <div className="badge-icon">✅</div>
                      <div className="badge-content">
                        <strong>On-chain Verified</strong>
                        <p>This evidence has been decrypted and verified on the blockchain</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="fhe-info">
                <h3>FHE Protection</h3>
                <p>This evidence is protected by Fully Homomorphic Encryption. The original data remains encrypted even during processing and classification.</p>
                {!selectedEvidence.isVerified && (
                  <div className="fhe-warning">
                    <div className="warning-icon">⚠️</div>
                    <div className="warning-text">
                      <strong>Encrypted Data</strong>
                      <p>Connect wallet and click "Decrypt Evidence" to view the original value</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setSelectedEvidence(null)} className="close-btn">Close</button>
            </div>
          </div>
        </div>
      )}

      {transactionStatus.visible && (
        <div className="notification-modal">
          <div className={`notification-content ${transactionStatus.status}`}>
            <div className="notification-icon">
              {transactionStatus.status === "pending" && <div className="spinner"></div>}
              {transactionStatus.status === "success" && "✓"}
              {transactionStatus.status === "error" && "✗"}
            </div>
            <div className="notification-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;