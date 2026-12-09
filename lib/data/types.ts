export interface Month { i: number; y: number; m: number; lab: string; mes: string }
export interface Supplier { id: number; n: string; pago: number; lead: number; otif: number }
export interface Family { id: number; l: number; n: string; base: number; mg: number; sup: number; fd: number }
export interface Product { id: number; n: string; f: number; l: number; code: string; price: number; cost: number; pop: number; dead: number }
export interface Vendor { id: number; n: string; z: number; skill: number; disc: number }
export interface Client {
  id: number; n: string; ch: number; z: number; b: number; v: number;
  size: number; start: number; churn: number; decl: number; g: number; pay: number;
  aff: number[]; skip: number; fam: number[];
  ar: number[]; limit: number;
}
export interface StockItem {
  units: number;
  br: number[];  // fraction of demand by depot
  sbr: number[]; // actual stock distribution (with imbalance)
  tr: { f: number; eta: number } | null;
}
export interface PurchaseOrder {
  id: string; sup: number; em: string; eta: string; amt: number;
  st: string; late: number; d: number;
}
export interface Facts {
  M: Uint8Array; C: Uint16Array; P: Uint16Array;
  Q: Float32Array; G: Float64Array; N: Float64Array; K: Float64Array;
  len: number;
}
export interface Dataset {
  months: Month[]; NM: number;
  ZONES: string[]; ZT: number[]; ZB: number[];
  CH: string[];
  BR: string[];
  LN: string[];
  PI: number[][]; CI: number[][];
  FAM: Family[]; SUP: Supplier[]; P: Product[];
  VEND: Vendor[]; CL: Client[];
  facts: Facts;
  cm: Float64Array; cday: Uint8Array;
  ST: StockItem[]; PO: PurchaseOrder[];
  company: string;
}
