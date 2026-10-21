export const rupees = (n?: number | null) => (n == null ? '₹ –' : `₹${Math.round(n).toLocaleString('en-IN')}`);
