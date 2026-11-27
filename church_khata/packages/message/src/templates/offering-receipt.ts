export interface OfferingReceiptPayload {
  receiptNumber: string;
  churchName: string;
  branchName: string;
  contributorName: string;
  contributorPhone: string;
  dateBs: string;
  dateAd: string;
  breakdown: Array<{
    fundName: string;
    amount: number;
  }>;
  totalAmount: number;
  paymentMethod: "CASH" | "CHEQUE" | "DIGITAL_QR";
}

export function generateReceiptSmsText(receipt: OfferingReceiptPayload): string {
  return `Thank you for your generous giving of NPR ${receipt.totalAmount.toLocaleString()} to ${receipt.churchName} (${receipt.branchName}) on ${receipt.dateBs}. Ref: ${receipt.receiptNumber}. May God bless your stewardship!`;
}

