import type { AccountingVoucher, LedgerAccount } from '../types/saara';

export interface LedgerBalanceRow {
  ledger: LedgerAccount;
  debitTotal: number;
  creditTotal: number;
  closingBalance: number; // positive = Debit, negative = Credit
}

export function formatInr(amount: number): string {
  const abs = Math.abs(amount);
  return `₹${abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function computeLedgerBalances(
  ledgers: LedgerAccount[],
  vouchers: AccountingVoucher[]
): LedgerBalanceRow[] {
  const debits = new Map<string, number>();
  const credits = new Map<string, number>();

  for (const vch of vouchers) {
    for (const line of vch.entries) {
      debits.set(line.ledgerId, (debits.get(line.ledgerId) || 0) + Number(line.debit || 0));
      credits.set(line.ledgerId, (credits.get(line.ledgerId) || 0) + Number(line.credit || 0));
    }
  }

  return ledgers.map((ledger) => {
    const debitTotal = debits.get(ledger.id) || 0;
    const creditTotal = credits.get(ledger.id) || 0;
    const closingBalance = ledger.openingBalance + debitTotal - creditTotal;
    return {
      ledger,
      debitTotal,
      creditTotal,
      closingBalance,
    };
  });
}

export function computeTrialBalance(ledgers: LedgerAccount[], vouchers: AccountingVoucher[]) {
  const rows = computeLedgerBalances(ledgers, vouchers).map((row) => {
    const debitBalance = row.closingBalance > 0 ? row.closingBalance : 0;
    const creditBalance = row.closingBalance < 0 ? Math.abs(row.closingBalance) : 0;
    return {
      ...row,
      debitBalance,
      creditBalance,
    };
  });

  const totalDebit = rows.reduce((s, r) => s + r.debitBalance, 0);
  const totalCredit = rows.reduce((s, r) => s + r.creditBalance, 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.05;

  return { rows, totalDebit, totalCredit, isBalanced };
}

export function computeProfitAndLoss(ledgers: LedgerAccount[], vouchers: AccountingVoucher[]) {
  const rows = computeLedgerBalances(ledgers, vouchers);

  const incomeRows = rows
    .filter((r) => r.ledger.group === 'Income')
    .map((r) => ({
      id: r.ledger.id,
      name: r.ledger.name,
      amount: Math.max(0, -r.closingBalance),
    }));

  const expenseRows = rows
    .filter((r) => r.ledger.group === 'Expenses')
    .map((r) => ({
      id: r.ledger.id,
      name: r.ledger.name,
      amount: Math.max(0, r.closingBalance),
    }));

  const totalIncome = incomeRows.reduce((s, r) => s + r.amount, 0);
  const totalExpenses = expenseRows.reduce((s, r) => s + r.amount, 0);
  const netProfit = totalIncome - totalExpenses;

  return { incomeRows, expenseRows, totalIncome, totalExpenses, netProfit };
}

export function computeBalanceSheet(ledgers: LedgerAccount[], vouchers: AccountingVoucher[]) {
  const rows = computeLedgerBalances(ledgers, vouchers);
  const { netProfit } = computeProfitAndLoss(ledgers, vouchers);

  const assetRows = rows
    .filter((r) => r.ledger.group === 'Assets' || (r.ledger.group === 'Duties & Taxes' && r.closingBalance > 0))
    .map((r) => ({
      id: r.ledger.id,
      name: r.ledger.name,
      group: r.ledger.group,
      amount: r.closingBalance,
    }));

  const liabilityRows = rows
    .filter(
      (r) =>
        r.ledger.group === 'Liabilities' ||
        r.ledger.group === 'Capital' ||
        (r.ledger.group === 'Duties & Taxes' && r.closingBalance < 0)
    )
    .map((r) => ({
      id: r.ledger.id,
      name: r.ledger.name,
      group: r.ledger.group,
      amount: -r.closingBalance,
    }));

  liabilityRows.push({
    id: 'current-net-profit',
    name: netProfit >= 0 ? 'Current Period Net Profit' : 'Current Period Net Loss',
    group: 'Capital',
    amount: netProfit,
  });

  const totalAssets = assetRows.reduce((s, r) => s + r.amount, 0);
  const totalLiabilitiesAndEquity = liabilityRows.reduce((s, r) => s + r.amount, 0);
  const isBalanced = Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.05;

  return {
    assetRows,
    liabilityRows,
    totalAssets,
    totalLiabilitiesAndEquity,
    isBalanced,
  };
}

export function computeGstSummary(vouchers: AccountingVoucher[]) {
  let outwardTaxable = 0;
  let outputGst = 0;
  let inwardTaxable = 0;
  let inputGstCredit = 0;

  for (const v of vouchers) {
    if (v.type === 'Sales') {
      outwardTaxable += Math.max(0, v.totalAmount - v.gstAmount);
      outputGst += v.gstAmount;
    } else if (v.type === 'Purchase') {
      inwardTaxable += Math.max(0, v.totalAmount - v.gstAmount);
      inputGstCredit += v.gstAmount;
    }
  }

  const netGstPayable = Math.max(0, outputGst - inputGstCredit);
  const excessItcCarryForward = Math.max(0, inputGstCredit - outputGst);

  return {
    outwardTaxable,
    outputGst,
    inwardTaxable,
    inputGstCredit,
    netGstPayable,
    excessItcCarryForward,
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateTallyXmlEnvelope(
  vouchers: AccountingVoucher[],
  companyName = 'SAARA Business Enterprises'
): string {
  const messages = vouchers
    .map((v) => {
      const tallyDate = v.date.replace(/-/g, '');
      const ledgerEntries = v.entries
        .map((e) => {
          const isDebit = e.debit > 0;
          const amount = isDebit ? -Math.abs(e.debit) : Math.abs(e.credit);
          return `            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${escapeXml(e.ledgerName)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${isDebit ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
              <AMOUNT>${amount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`;
        })
        .join('\n');

      return `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="${escapeXml(v.type)}" ACTION="Create">
            <DATE>${escapeXml(tallyDate)}</DATE>
            <VOUCHERTYPENAME>${escapeXml(v.type)}</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${escapeXml(v.voucherNumber)}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${escapeXml(v.partyName)}</PARTYLEDGERNAME>
            <NARRATION>${escapeXml(v.narration)}</NARRATION>
${ledgerEntries}
          </VOUCHER>
        </TALLYMESSAGE>`;
    })
    .join('\n');

  return `<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${escapeXml(companyName)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${messages}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

export function generateCsvExport(headers: string[], rows: Array<Array<string | number>>): string {
  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
}
