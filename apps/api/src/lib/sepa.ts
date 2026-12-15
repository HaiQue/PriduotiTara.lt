import { normalizeIban } from '@priduotitara/shared';

export interface SepaTransfer {
  id: string;
  name: string;
  iban: string;
  amountCents: number;
  remittance: string;
}

export interface SepaDebtor {
  name: string;
  iban: string;
  bic?: string;
}

function esc(s: string): string {
  // SEPA leidžia ribotą simbolių rinkinį; lietuviškas raides bankai dažniausiai priima, XML specialius simbolius pakeičiame.
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const amount = (cents: number) => (cents / 100).toFixed(2);

/**
 * Sugeneruoja SEPA kredito pervedimų failą (pain.001.001.03), kurį galima
 * importuoti į verslo internetinę bankininkystę (Swedbank, SEB, Luminor, Revolut Business ir kt.).
 */
export function buildPain001(debtor: SepaDebtor, transfers: SepaTransfer[], now = new Date()): string {
  const msgId = `PT-${now
    .toISOString()
    .replace(/[-:TZ.]/g, '')
    .slice(0, 14)}`;
  const total = transfers.reduce((s, t) => s + t.amountCents, 0);
  const execDate = now.toISOString().slice(0, 10);
  const txs = transfers
    .map(
      (t) => `      <CdtTrfTxInf>
        <PmtId><EndToEndId>${esc(t.id.replace(/-/g, '').slice(0, 35))}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="EUR">${amount(t.amountCents)}</InstdAmt></Amt>
        <Cdtr><Nm>${esc(t.name.slice(0, 70))}</Nm></Cdtr>
        <CdtrAcct><Id><IBAN>${normalizeIban(t.iban)}</IBAN></Id></CdtrAcct>
        <RmtInf><Ustrd>${esc(t.remittance.slice(0, 140))}</Ustrd></RmtInf>
      </CdtTrfTxInf>`,
    )
    .join('\n');
  const dbtrAgt = debtor.bic
    ? `<DbtrAgt><FinInstnId><BIC>${esc(debtor.bic)}</BIC></FinInstnId></DbtrAgt>`
    : `<DbtrAgt><FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId></DbtrAgt>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.03">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${msgId}</MsgId>
      <CreDtTm>${now.toISOString().slice(0, 19)}</CreDtTm>
      <NbOfTxs>${transfers.length}</NbOfTxs>
      <CtrlSum>${amount(total)}</CtrlSum>
      <InitgPty><Nm>${esc(debtor.name)}</Nm></InitgPty>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>${msgId}-1</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <NbOfTxs>${transfers.length}</NbOfTxs>
      <CtrlSum>${amount(total)}</CtrlSum>
      <PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl></PmtTpInf>
      <ReqdExctnDt>${execDate}</ReqdExctnDt>
      <Dbtr><Nm>${esc(debtor.name)}</Nm></Dbtr>
      <DbtrAcct><Id><IBAN>${normalizeIban(debtor.iban)}</IBAN></Id></DbtrAcct>
      ${dbtrAgt}
      <ChrgBr>SLEV</ChrgBr>
${txs}
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>
`;
}
