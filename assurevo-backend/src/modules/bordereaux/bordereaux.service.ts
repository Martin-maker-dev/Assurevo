import { BadRequestException, ForbiddenException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';
import * as iconv from 'iconv-lite';

export interface ParsedBorderRow {
  policy_number: string | null;
  insured_name: string | null;
  product_code: string | null;
  insurer_name: string | null;
  effect_date: string | null;
  termination_date: string | null;
  gross_premium: number | null;
  gross_commission: number | null;
  commission_rate_pct: number | null;
  line_type: 'COMMISSION' | 'DE-COMMISSION';
  cancellation_reason: string | null;
}

/** Fuzzy column-header normaliser — maps French insurer variants to canonical keys */
const HEADER_MAP: Record<string, keyof ParsedBorderRow> = {
  // policy_number
  'numero police': 'policy_number', 'n° police': 'policy_number', 'no police': 'policy_number',
  'numéro police': 'policy_number', 'num police': 'policy_number', 'police': 'policy_number',
  'contrat': 'policy_number', 'n contrat': 'policy_number', 'numero contrat': 'policy_number',
  'numéro contrat': 'policy_number', 'policy number': 'policy_number', 'policy_number': 'policy_number',
  // insured_name
  'assuré': 'insured_name', 'assure': 'insured_name', 'nom assuré': 'insured_name',
  'nom assure': 'insured_name', 'client': 'insured_name', 'nom client': 'insured_name',
  'insured': 'insured_name', 'insured_name': 'insured_name', 'souscripteur': 'insured_name',
  // product_code
  'produit': 'product_code', 'code produit': 'product_code', 'produit code': 'product_code',
  'product': 'product_code', 'product_code': 'product_code', 'garantie': 'product_code',
  'branche': 'product_code', 'nature': 'product_code',
  // insurer_name
  'compagnie': 'insurer_name', 'assureur': 'insurer_name', 'insurer': 'insurer_name',
  'insurer_name': 'insurer_name', 'compagnie assurance': 'insurer_name',
  // effect_date
  'date effet': 'effect_date', 'date d\'effet': 'effect_date', 'effet': 'effect_date',
  'date début': 'effect_date', 'date debut': 'effect_date', 'effect_date': 'effect_date',
  'start date': 'effect_date',
  // termination_date
  'date échéance': 'termination_date', 'date echeance': 'termination_date', 'échéance': 'termination_date',
  'echeance': 'termination_date', 'date fin': 'termination_date', 'termination_date': 'termination_date',
  'end date': 'termination_date', 'date résiliation': 'termination_date',
  // gross_premium
  'prime ttc': 'gross_premium', 'prime ht': 'gross_premium', 'prime brute': 'gross_premium',
  'prime': 'gross_premium', 'gross premium': 'gross_premium', 'gross_premium': 'gross_premium',
  'cotisation': 'gross_premium', 'cotisation ttc': 'gross_premium',
  // gross_commission
  'commission': 'gross_commission', 'commission brute': 'gross_commission',
  'montant commission': 'gross_commission', 'gross commission': 'gross_commission',
  'gross_commission': 'gross_commission', 'com': 'gross_commission', 'honoraires': 'gross_commission',
  // commission_rate_pct
  'taux commission': 'commission_rate_pct', 'taux': 'commission_rate_pct',
  'taux com': 'commission_rate_pct', 'tx com': 'commission_rate_pct',
  'commission rate': 'commission_rate_pct', 'commission_rate_pct': 'commission_rate_pct',
  'tx commission': 'commission_rate_pct',
  // line_type
  'type': 'line_type', 'type ligne': 'line_type', 'nature ligne': 'line_type',
  'line_type': 'line_type', 'ligne': 'line_type',
  // cancellation_reason
  'motif': 'cancellation_reason', 'motif résiliation': 'cancellation_reason',
  'motif resiliation': 'cancellation_reason', 'cancellation_reason': 'cancellation_reason',
  'raison': 'cancellation_reason',
};

function normaliseHeader(h: string): string {
  return h.toLowerCase().trim().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ');
}

function parseDecimal(v: unknown): number | null {
  if (v == null || v === '') return null;
  const s = String(v).trim().replace(/\s/g, '').replace(/[€$]/g, '');
  // Handle French decimal comma
  const normalised = s.includes(',') && !s.includes('.') ? s.replace(',', '.') : s.replace(/,(?=\d{3})/g, '');
  const n = parseFloat(normalised.replace(/[()]/g, ''));
  return isFinite(n) ? n : null;
}

function parseLineType(v: unknown): 'COMMISSION' | 'DE-COMMISSION' {
  const s = String(v ?? '').trim().toUpperCase();
  if (s.includes('DE-COMMISSION') || s.includes('DÉCOMMISSION') || s.includes('ANNUL') || s.includes('RESIL')) {
    return 'DE-COMMISSION';
  }
  return 'COMMISSION';
}

function mapRowToCanonical(raw: Record<string, unknown>, headerMapping: Map<string, keyof ParsedBorderRow>): ParsedBorderRow {
  const get = (key: keyof ParsedBorderRow): unknown => {
    for (const [rawKey, canonKey] of headerMapping) {
      if (canonKey === key && raw[rawKey] !== undefined) return raw[rawKey];
    }
    return undefined;
  };

  return {
    policy_number: get('policy_number') != null ? String(get('policy_number')).trim() || null : null,
    insured_name: get('insured_name') != null ? String(get('insured_name')).trim() || null : null,
    product_code: get('product_code') != null ? String(get('product_code')).trim() || null : null,
    insurer_name: get('insurer_name') != null ? String(get('insurer_name')).trim() || null : null,
    effect_date: get('effect_date') != null ? String(get('effect_date')).trim() || null : null,
    termination_date: get('termination_date') != null ? String(get('termination_date')).trim() || null : null,
    gross_premium: parseDecimal(get('gross_premium')),
    gross_commission: parseDecimal(get('gross_commission')),
    commission_rate_pct: parseDecimal(get('commission_rate_pct')),
    line_type: parseLineType(get('line_type')),
    cancellation_reason: get('cancellation_reason') != null ? String(get('cancellation_reason')).trim() || null : null,
  };
}

const formatDate = (d: string | null) => {
  if (!d) return '—';
  const date = new Date(d);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
};

const formatAmount = (v: number | null) => (v ?? 0).toFixed(2);

@Injectable()
export class BordereauService {
  private readonly docusealApiKey: string;
  private readonly docusealApiUrl: string;

  constructor(
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
  ) {
    this.docusealApiKey = config.get<string>('DOCUSEAL_API_KEY') ?? '';
    this.docusealApiUrl = config.get<string>('DOCUSEAL_API_URL') ?? 'https://api.docuseal.com';
  }

  async generateCertified(userId: string, body: { bordereauId: string; agentId: string }) {
    const { bordereauId, agentId } = body;
    if (!bordereauId || !agentId) throw new BadRequestException('bordereauId and agentId are required');

    const sb = this.supabase.admin;

    const { data: roleRow } = await sb.from('user_roles').select('role').eq('user_id', userId).single();
    if (roleRow?.role !== 'cabinet') throw new ForbiddenException('Cabinet role required');

    const { data: bordereau } = await sb.from('bordereaux').select('*').eq('id', bordereauId).single();

    const { data: lines } = await sb
      .from('commission_lines').select('*').eq('bordereau_id', bordereauId).eq('agent_id', agentId)
      .in('status', ['certifie', 'retro']).order('created_at', { ascending: true });

    const lineIds = (lines || []).map((l: any) => l.id);
    const { data: retros } = lineIds.length > 0
      ? await sb.from('retro_commissions').select('*').in('commission_line_id', lineIds)
      : { data: [] };

    const { data: agentProfile } = await sb.from('profiles').select('first_name, last_name, siret, adresse').eq('user_id', agentId).single();

    const { data: userProfile } = await sb.from('profiles').select('id').eq('user_id', userId).single();
    const { data: ownMembership } = userProfile
      ? await sb.from('profile_memberships').select('cabinet_id').eq('profile_id', userProfile.id).maybeSingle()
      : { data: null };

    const { data: cabinet } = ownMembership?.cabinet_id
      ? await sb.from('cabinets').select('name').eq('id', ownMembership.cabinet_id).single()
      : { data: null };

    // Build PDF
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let page = pdfDoc.addPage([595, 842]);
    const { width, height } = page.getSize();
    let y = height - 50;

    const drawText = (text: string, x: number, bold = false, size = 9) => {
      const safeText = String(text).replace(/[^\x20-\x7E]/g, '?');
      page.drawText(safeText, { x, y, size, font: bold ? fontBold : font, color: rgb(0, 0, 0) });
    };

    const checkPage = () => {
      if (y < 120) {
        page = pdfDoc.addPage([595, 842]);
        y = height - 50;
      }
    };

    drawText('BORDEREAU CERTIFIE DE COMMISSIONS', 50, true, 13);
    y -= 20;
    drawText(`Cabinet : ${cabinet?.name || ''}`, 50, false, 10);
    y -= 14;
    drawText(`Agent   : ${agentProfile?.first_name || ''} ${agentProfile?.last_name || ''}`.trim(), 50, false, 10);
    if (agentProfile?.siret) { y -= 12; drawText(`SIRET   : ${agentProfile.siret}`, 50, false, 9); }
    y -= 14;
    drawText(`Periode : ${formatDate(bordereau?.period_start)} au ${formatDate(bordereau?.period_end)}`, 50, false, 10);
    y -= 20;

    page.drawLine({ start: { x: 50, y }, end: { x: width - 50, y }, thickness: 0.5, color: rgb(0, 0, 0) });
    y -= 18;

    const cols = [20, 50, 55, 75, 55, 50, 50, 50];
    const headers = ['N', 'D.Sig', 'Client', 'Compagnie', 'Produit', 'Base HT', 'Comm.', 'Statut'];
    let x = 50;
    headers.forEach((h, i) => { drawText(h, x, true, 7); x += cols[i]; });
    y -= 6;
    page.drawLine({ start: { x: 50, y }, end: { x: width - 50, y }, thickness: 0.5, color: rgb(0, 0, 0) });
    y -= 14;

    let totalBrut = 0;
    let totalRetro = 0;

    (lines || []).forEach((line: any, idx: number) => {
      checkPage();
      x = 50;
      const row = [
        String(idx + 1),
        formatDate(line.date_signature),
        (line.client_name || '').substring(0, 12),
        (line.company_name || '').substring(0, 10),
        (line.product_name || '').substring(0, 10),
        formatAmount(line.base_ht),
        formatAmount(line.commission_amount),
        line.status === 'certifie' ? 'Certifie' : 'Retro',
      ];
      row.forEach((cell, i) => { drawText(cell, x, false, 7); x += cols[i]; });
      totalBrut += Number(line.commission_amount) || 0;
      if (line.retro_amount) totalRetro += Number(line.retro_amount) || 0;
      y -= 12;
    });

    if ((retros || []).length > 0) {
      y -= 10; checkPage();
      page.drawLine({ start: { x: 50, y }, end: { x: width - 50, y }, thickness: 0.3, color: rgb(0.7, 0.7, 0.7) });
      y -= 14;
      drawText('RETROCOMMISSIONS', 50, true, 9);
      y -= 12;
      (retros || []).forEach((r: any) => {
        checkPage();
        drawText(`- ${r.reason}: -${formatAmount(r.amount)} EUR`, 60, false, 8);
        if (r.notes) { y -= 10; drawText(`  (${r.notes})`, 70, false, 7); }
        y -= 12;
      });
    }

    y -= 10; checkPage();
    page.drawLine({ start: { x: 50, y }, end: { x: width - 50, y }, thickness: 0.5, color: rgb(0, 0, 0) });
    y -= 18;
    drawText(`Total brut       : ${formatAmount(totalBrut)} EUR`, width - 240, true, 10);
    y -= 14;
    if (totalRetro > 0) { drawText(`Total retros     : -${formatAmount(totalRetro)} EUR`, width - 240, false, 10); y -= 14; }
    drawText(`NET A PAYER      : ${formatAmount(totalBrut - totalRetro)} EUR`, width - 240, true, 11);
    y -= 40;
    drawText("J'atteste l'exactitude de ce bordereau certifie.", 50, false, 9);
    y -= 30;
    drawText('Signature cabinet :', 50, true, 10);
    page.drawRectangle({ x: 50, y: y - 60, width: 160, height: 50, borderColor: rgb(0.7, 0.7, 0.7), borderWidth: 0.5 });

    const pdfBytes = await pdfDoc.save();
    const filename = `bordereaux/certified_${bordereauId}_${agentId}_${Date.now()}.pdf`;

    const { error: uploadError } = await sb.storage.from('documents').upload(filename, Buffer.from(pdfBytes), { contentType: 'application/pdf', upsert: true });
    if (uploadError) throw new InternalServerErrorException(uploadError.message);

    const { data: urlData } = sb.storage.from('documents').getPublicUrl(filename);

    await sb.from('bordereaux').update({
      pdf_certified_url: urlData.publicUrl, certified_at: new Date().toISOString(), certified_by: userId,
    }).eq('id', bordereauId);

    return { pdfUrl: urlData.publicUrl };
  }

  async sendSignature(userId: string, body: any) {
    const { bordereauId, cabinetEmail, cabinetName, mandataireEmail, mandataireName } = body;
    if (!bordereauId) throw new BadRequestException('bordereauId is required');
    if (!cabinetEmail || !cabinetName) throw new BadRequestException('cabinetEmail and cabinetName are required');
    if (!mandataireEmail || !mandataireName) throw new BadRequestException('mandataireEmail and mandataireName are required');

    const sb = this.supabase.admin;

    const { data: roleRow } = await sb.from('user_roles').select('role').eq('user_id', userId).single();
    if (roleRow?.role !== 'cabinet') throw new ForbiddenException('Cabinet role required');

    const { data: bordereau, error: bdxError } = await sb
      .from('bordereaux').select('id, pdf_certified_url, bordereau_number, signature_status').eq('id', bordereauId).single();

    if (bdxError || !bordereau) throw new BadRequestException('Bordereau not found');
    if (!bordereau.pdf_certified_url) throw new BadRequestException('Le bordereau doit etre certifie avant signature');
    if (bordereau.signature_status && !['none', 'declined'].includes(bordereau.signature_status)) {
      throw new BadRequestException('Le bordereau est deja en cours de signature');
    }

    if (!this.docusealApiKey) {
      await sb.from('bordereaux').update({
        signature_status: 'pending_cabinet',
        docuseal_submission_id: `simulated_${Date.now()}`,
        mandataire_email: mandataireEmail,
      }).eq('id', bordereauId);
      return { success: true, message: 'Signature simulee (DocuSeal non configure)' };
    }

    const urlParts = bordereau.pdf_certified_url.split('/storage/v1/object/public/');
    if (urlParts.length < 2) throw new BadRequestException('Invalid PDF URL format');
    const storagePath = urlParts[1];
    const pathParts = storagePath.split('/');
    const bucket = pathParts[0];
    const filePath = pathParts.slice(1).join('/');

    const { data: pdfData, error: dlErr } = await sb.storage.from(bucket).download(filePath);
    if (dlErr || !pdfData) throw new InternalServerErrorException(`Failed to download PDF: ${dlErr?.message}`);

    const pdfBuffer = await pdfData.arrayBuffer();
    const pdfBase64 = Buffer.from(pdfBuffer).toString('base64');

    const docusealHeaders = { 'X-Auth-Token': this.docusealApiKey, 'Content-Type': 'application/json' };

    const templateRes = await fetch(`${this.docusealApiUrl}/templates/pdf`, {
      method: 'POST', headers: docusealHeaders,
      body: JSON.stringify({
        name: `Bordereau ${bordereau.bordereau_number}`,
        external_id: `bordereau_${bordereauId}_${Date.now()}`,
        documents: [{
          name: `bordereau_${bordereau.bordereau_number}.pdf`, file: pdfBase64,
          fields: [
            { name: 'Signature Cabinet', type: 'signature', role: 'Cabinet', required: true, areas: [{ page: -1, x: 0.10, y: 0.70, w: 0.35, h: 0.12 }] },
            { name: 'Date Cabinet', type: 'date', role: 'Cabinet', required: true, areas: [{ page: -1, x: 0.10, y: 0.85, w: 0.20, h: 0.04 }] },
            { name: 'Signature Mandataire', type: 'signature', role: 'Mandataire', required: true, areas: [{ page: -1, x: 0.55, y: 0.70, w: 0.35, h: 0.12 }] },
            { name: 'Date Mandataire', type: 'date', role: 'Mandataire', required: true, areas: [{ page: -1, x: 0.55, y: 0.85, w: 0.20, h: 0.04 }] },
          ],
        }],
      }),
    });
    if (!templateRes.ok) throw new InternalServerErrorException(await templateRes.text());
    const template = await templateRes.json();

    const subRes = await fetch(`${this.docusealApiUrl}/submissions`, {
      method: 'POST', headers: docusealHeaders,
      body: JSON.stringify({
        template_id: template.id, send_email: true, order: 'preserved',
        message: {
          subject: `Bordereau de commissions ${bordereau.bordereau_number} - Signature requise`,
          body: `Bonjour,\n\nVeuillez signer le bordereau de commissions certifie n deg ${bordereau.bordereau_number}.\n\nCliquez sur le lien suivant pour signer :\n{{submitter.link}}\n\nCordialement`,
        },
        submitters: [
          { role: 'Cabinet', email: cabinetEmail, name: cabinetName, send_email: true },
          { role: 'Mandataire', email: mandataireEmail, name: mandataireName, send_email: true },
        ],
      }),
    });
    if (!subRes.ok) throw new InternalServerErrorException(await subRes.text());

    const result = await subRes.json();
    const submitter = Array.isArray(result) ? result[0] : result;
    const submissionId = submitter.submission_id;

    await sb.from('bordereaux').update({
      signature_status: 'pending_cabinet', docuseal_submission_id: submissionId?.toString(), mandataire_email: mandataireEmail,
    }).eq('id', bordereauId);

    return { success: true, submissionId, message: 'Signature request sent successfully' };
  }

  parseUpload(buffer: Buffer, mimetype: string, originalname: string): { rows: ParsedBorderRow[]; detectedEncoding: string } {
    const lowerName = originalname.toLowerCase();
    const isXls = lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx') || mimetype.includes('spreadsheet') || mimetype.includes('excel');

    let rows: ParsedBorderRow[] = [];
    let detectedEncoding = 'UTF-8';

    if (isXls) {
      // SheetJS handles encoding internally for XLS/XLSX
      const wb = XLSX.read(buffer, { type: 'buffer', codepage: 1252 });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) throw new BadRequestException('Le fichier XLS/XLSX ne contient aucune feuille');
      const ws = wb.Sheets[sheetName];
      const rawRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { defval: null, raw: false });

      if (rawRows.length === 0) throw new BadRequestException('Le fichier est vide ou ne contient aucune ligne de données');

      // Build header mapping from first row keys
      const headerMapping = new Map<string, keyof ParsedBorderRow>();
      for (const rawKey of Object.keys(rawRows[0])) {
        const norm = normaliseHeader(rawKey);
        const canonical = HEADER_MAP[norm];
        if (canonical) headerMapping.set(rawKey, canonical);
      }

      rows = rawRows.map((r) => mapRowToCanonical(r, headerMapping));
    } else {
      // CSV — detect encoding from BOM or try UTF-8 first, fallback to ISO-8859-1
      let csvText: string;
      if (buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
        // UTF-8 BOM
        csvText = buffer.slice(3).toString('utf8');
        detectedEncoding = 'UTF-8 (BOM)';
      } else if (buffer[0] === 0xff && buffer[1] === 0xfe) {
        // UTF-16 LE BOM
        csvText = iconv.decode(buffer.slice(2), 'utf16-le');
        detectedEncoding = 'UTF-16 LE';
      } else {
        // Heuristic: check for typical ISO-8859-1 French characters (é=0xe9, è=0xe8, etc.)
        const hasHighBytes = [...buffer.slice(0, 2000)].some((b) => b > 0x7f && b < 0xa0);
        if (hasHighBytes) {
          csvText = iconv.decode(buffer, 'iso-8859-1');
          detectedEncoding = 'ISO-8859-1';
        } else {
          csvText = buffer.toString('utf8');
          detectedEncoding = 'UTF-8';
        }
      }

      // Auto-detect delimiter: semicolon is common in French exports
      const firstLine = csvText.split('\n')[0] ?? '';
      const delimiter = firstLine.includes(';') ? ';' : ',';

      const lines = csvText.split(/\r?\n/);
      if (lines.length < 2) throw new BadRequestException('Le fichier CSV ne contient pas de données');

      const headers = lines[0].split(delimiter).map((h) => h.replace(/^["']|["']$/g, '').trim());
      const headerMapping = new Map<string, keyof ParsedBorderRow>();
      for (const h of headers) {
        const norm = normaliseHeader(h);
        const canonical = HEADER_MAP[norm];
        if (canonical) headerMapping.set(h, canonical);
      }

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const values = line.split(delimiter).map((v) => v.replace(/^["']|["']$/g, '').trim());
        const raw: Record<string, unknown> = {};
        headers.forEach((h, idx) => { raw[h] = values[idx] ?? null; });
        rows.push(mapRowToCanonical(raw, headerMapping));
      }
    }

    // Filter out completely empty rows
    rows = rows.filter((r) =>
      r.policy_number || r.insured_name || r.gross_commission != null || r.gross_premium != null
    );

    return { rows, detectedEncoding };
  }
}
