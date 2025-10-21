import { Client } from '@microsoft/microsoft-graph-client';
import { AuthenticationProvider } from '@microsoft/microsoft-graph-client';
import { ConfidentialClientApplication } from '@azure/msal-node';

// Custom authentication provider for Microsoft Graph
class AppAuthProvider implements AuthenticationProvider {
  private msalInstance: ConfidentialClientApplication;

  constructor(clientId: string, clientSecret: string, tenantId: string) {
    this.msalInstance = new ConfidentialClientApplication({
      auth: {
        clientId: clientId,
        clientSecret: clientSecret,
        authority: `https://login.microsoftonline.com/${tenantId}`
      }
    });
  }

  async getAccessToken(): Promise<string> {
    try {
      const clientCredentialRequest = {
        scopes: ['https://graph.microsoft.com/.default'],
      };

      const response = await this.msalInstance.acquireTokenSilent(clientCredentialRequest);
      return response?.accessToken || '';
    } catch (error) {
      console.log('Silent token acquisition failed, acquiring token using client credentials');
      const clientCredentialRequest = {
        scopes: ['https://graph.microsoft.com/.default'],
      };

      const response = await this.msalInstance.acquireTokenByClientCredential(clientCredentialRequest);
      return response?.accessToken || '';
    }
  }
}

interface MicrosoftEmailParams {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
  attachments?: Array<{
    content: string;
    filename: string;
    type: string;
  }>;
}

let graphClient: Client | null = null;

// Initialize Microsoft Graph client
function initializeGraphClient(): boolean {
  try {
    const clientId = process.env.MICROSOFT_CLIENT_ID;
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
    const tenantId = process.env.MICROSOFT_TENANT_ID;

    if (!clientId || !clientSecret || !tenantId) {
      console.warn("Microsoft Graph credentials not configured. Skipping Graph client initialization.");
      return false;
    }

    const authProvider = new AppAuthProvider(clientId, clientSecret, tenantId);
    
    graphClient = Client.initWithMiddleware({
      authProvider: authProvider
    });

    console.log("✅ Microsoft Graph client initialized successfully");
    return true;
  } catch (error) {
    console.error("❌ Failed to initialize Microsoft Graph client:", error);
    return false;
  }
}

export async function sendEmailViaGraph(params: MicrosoftEmailParams): Promise<boolean> {
  try {
    if (!graphClient) {
      const initialized = initializeGraphClient();
      if (!initialized) {
        console.error('Microsoft Graph client not initialized');
        return false;
      }
    }

    // Prepare attachments for Microsoft Graph format
    const attachments = params.attachments?.map(attachment => ({
      '@odata.type': '#microsoft.graph.fileAttachment',
      name: attachment.filename,
      contentType: attachment.type,
      contentBytes: attachment.content
    })) || [];

    const message = {
      subject: params.subject,
      body: {
        contentType: params.html ? 'HTML' : 'Text',
        content: params.html || params.text || ''
      },
      toRecipients: [
        {
          emailAddress: {
            address: params.to
          }
        }
      ],
      attachments: attachments.length > 0 ? attachments : undefined
    };

    // Send the email using the from address as the sender
    await graphClient!.api(`/users/${params.from}/sendMail`).post({
      message: message
    });

    console.log('✅ Email sent successfully via Microsoft Graph to:', params.to);
    return true;
  } catch (error) {
    console.error('❌ Microsoft Graph email error:', error);
    return false;
  }
}

// Check if Microsoft Graph is available
export function isMicrosoftGraphAvailable(): boolean {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  const tenantId = process.env.MICROSOFT_TENANT_ID;
  
  return !!(clientId && clientSecret && tenantId);
}

// Initialize on module load
if (isMicrosoftGraphAvailable()) {
  initializeGraphClient();
} else {
  console.log("Microsoft Graph credentials not found. Email will use SendGrid if available.");
}