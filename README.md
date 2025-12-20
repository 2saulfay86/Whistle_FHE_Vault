# Confidential Whistleblower Vault

The **Confidential Whistleblower Vault** serves as a secure platform designed for anonymous evidence submission, utilizing **Zama's Fully Homomorphic Encryption technology**. This innovative framework allows users to submit sensitive information securely while determining the necessity of its disclosure only after processing the evidence in a highly confidential manner.

## Addressing a Critical Issue 

In today’s world, whistleblowers face immense risks when it comes to submitting evidence of wrongdoing or illegal activities. The need for a secure, private, and anonymous platform is paramount to protect these individuals from retaliation, ensuring that their voices can be heard without fear of exposure. Traditional reporting channels often compromise anonymity and leave critical evidence vulnerable to interception or misuse.

## The Zama FHE Solution

Our platform leverages **Zama's Fully Homomorphic Encryption (FHE)** to process evidence without exposing the underlying data, creating a robust framework for confidentiality and security. With the implementation of Zama's open-source libraries, such as **Concrete** and the **zama-fhe SDK**, our vault categorizes, verifies, and processes submissions while maintaining the highest standards of privacy. This enables whistleblowers to submit evidence without the risk of revealing their identities or the sensitive content involved until absolutely necessary.

## Core Functionalities

The **Confidential Whistleblower Vault** offers a variety of features tailored to protect whistleblowers while enhancing the submission process:

1. **End-to-End Encrypted Evidence Submission**: Ensure that all submitted data remains encrypted from the moment of entry until processing.
2. **FHE Keyword Auto-Classification**: Automatically classify evidence based on keywords encrypted using Fully Homomorphic Encryption, facilitating efficient handling without compromising security.
3. **Anonymous Privacy Voting Pre-Screening**: Conduct preliminary assessments through anonymized voting mechanisms, ensuring fair evaluation without disclosing respondent identities.
4. **Encrypted Communication Channels**: Maintain secure lines of communication between whistleblowers and authorized personnel, ensuring that all interactions remain confidential.

## Technology Stack

The development of the **Confidential Whistleblower Vault** integrates a range of technologies, including:

- **Zama FHE SDK**: The backbone of our confidential computing capabilities.
- **Node.js**: For server-side operations and handling asynchronous requests.
- **Hardhat/Foundry**: Tools used for smart contract development and testing.
- **Express.js**: Framework for creating APIs and web servers.

## Project Structure

Here's a quick overview of the directory structure for the project:
/Confidential_Whistleblower_Vault
├── contracts
│   └── Whistle_FHE_Vault.sol
├── src
│   ├── index.js
│   ├── routes.js
│   └── fhem.js
├── tests
│   └── WhistleFHE.test.js
├── package.json
└── README.md

## Setting Up the Project

To get started with the **Confidential Whistleblower Vault**, follow these installation instructions:

1. **Install Node.js**: Ensure that Node.js is installed on your machine. You can download it from the official Node.js website.
2. **Install Hardhat/Foundry**: Set up your development environment with either Hardhat or Foundry.
3. **Install Dependencies**:
   - Navigate to the project folder.
   - Run the command: `npm install` to install all necessary libraries, including Zama's FHE libraries.

**Important**: Do not use `git clone` or any repository URLs. Instead, download or unzip the project files directly.

## Building and Running the Vault

With everything set up, you can now build and run the project. Here are the commands to do so:

1. **Compile the Smart Contracts**:bash
   npx hardhat compile

2. **Run the Tests**:bash
   npx hardhat test

3. **Start the Application**:bash
   node src/index.js

Once the application is running, you can access the vault and begin submitting evidence through the secure platform.

## Example Code Snippet

Here’s a simple code example demonstrating how to submit evidence securely:javascript
const { encryptEvidence } = require('./fhem');

async function submitEvidence(evidence) {
    try {
        const encryptedEvidence = await encryptEvidence(evidence);
        // Send encrypted evidence to the vault's API
        const response = await fetch('/api/submit', {
            method: 'POST',
            body: JSON.stringify({ evidence: encryptedEvidence }),
            headers: { 'Content-Type': 'application/json' }
        });
        const result = await response.json();
        console.log('Evidence submitted successfully:', result);
    } catch (error) {
        console.error('Error submitting evidence:', error);
    }
}

// Example usage
submitEvidence("This is the sensitive evidence to report.");

## Acknowledgements

This project is **Powered by Zama**. We express our gratitude to the Zama team for their pioneering advancements in Fully Homomorphic Encryption technology and their commitment to open-source tools. Their innovative solutions make confidential blockchain applications possible, enabling us to create a secure environment for whistleblowers everywhere.

---

With the **Confidential Whistleblower Vault**, we aim to empower individuals to stand against wrongdoing securely and anonymously. Join us in our mission to protect whistleblowers and promote integrity in society.