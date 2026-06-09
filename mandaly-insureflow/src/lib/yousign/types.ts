export interface YouSignSignatureRequest {
  name: string;
  delivery_mode: 'email' | 'none';
  timezone?: string;
  email_custom_note?: string;
  expiration_date?: string;
}

export interface YouSignDocument {
  nature: 'signable_document';
  parse_anchors: boolean;
  file: string; // Base64
  name: string;
}

export interface YouSignSigner {
  info: {
    first_name: string;
    last_name: string;
    email: string;
    phone_number?: string;
    locale: string;
  };
  signature_level: 'electronic_signature' | 'advanced_signature' | 'qualified_signature';
  signature_authentication_mode?: 'otp_sms' | 'otp_email' | 'no_otp';
  fields: YouSignField[];
}

export interface YouSignField {
  document_id: string;
  type: 'signature' | 'text' | 'checkbox';
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type SignatureStatus = 
  | 'pending'
  | 'sent'
  | 'opened'
  | 'signed'
  | 'completed'
  | 'declined'
  | 'expired'
  | 'canceled';
