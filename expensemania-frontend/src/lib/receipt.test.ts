import {describe,it,expect} from 'vitest';
import {parseReceiptText} from './receipt';
describe('receipt import safety and INR extraction',()=>{
 it.each([
  ['PhonePe','PhonePe\nTransaction Successful\n₹420.50\nPaid to\nSouth Indian Cafe\nNote: Lunch\nUTR: 123456789012\n31 Dec 2026',420.5,'food'],
  ['Google Pay','Google Pay\nPaid to\nMetro Rail\n₹125.00\nCompleted\nUPI transaction ID: 123456789012\n31 December 2026',125,'transport'],
  ['Paytm','Paytm\nPaid Successfully\nINR 1,23,456.78\nPaid to: Utility Shop\nUPI Ref No: 123456789012',123456.78,'bills'],
  ['BharatPe outgoing','BharatPe\nPayment successful\nAmount paid: Rs. 247.50\nPayee: City Pharmacy',247.5,'health'],
  ['printed receipt','Little Cafe\nTax Invoice\nSubtotal 300\nCGST 15\nSGST 15\nGrand Total ₹330.00',330,'food'],
 ])('%s extracts amount and category',(_name,raw,amt,category)=>{const d=parseReceiptText(raw);expect(d).toMatchObject({amount:amt,category,blocked:false});});
 it.each([
  ['declined','PhonePe\nTransaction declined\nPaid to: Coffee Shop\n₹250.00'],
  ['pending','Google Pay\nPayment pending\nPaid to: Cafe\n₹150.00'],
  ['incoming','BharatPe\nPayment received\n₹750.00\nReceived from: Sam\nSuccessful'],
  ['refund','Paytm\nRefund successful\n₹200.00'],
  ['QR only','BharatPe\nScan QR code to pay\nCity Cafe\n₹100.00'],
  ['unknown status','PhonePe\nPaid to: Cafe\n₹100.00'],
  ['collect request','UPI\nPayment request\n₹50.00\nPayee: Cafe'],
  ['mixed transactions','UPI\nPayment successful\nPaid to: Cafe\n₹150.00\nUTR: 123456789012\nUTR: 123456789013'],
  ['foreign','Grand total USD 320\nCafe'],
 ])('%s blocks suggestions',(_name,raw)=>{expect(parseReceiptText(raw)).toMatchObject({amount:null,category:null,note:'',date:null,blocked:true});});
 it('repeated same UTR does not count as two transactions',()=>expect(parseReceiptText('PhonePe\nPayment successful\nPaid to: Cafe\n₹200.00\nUTR: 123456789012\nUPI reference: 123456789012')).toMatchObject({amount:200,reference:'123456789012',blocked:false}));
 it('ambiguous totals require manual amount',()=>expect(parseReceiptText('Cafe\nGrand Total 400.00\nGrand Total 410.00')).toMatchObject({amount:null,category:'food'}));
 it('does not confuse transaction number with amount',()=>expect(parseReceiptText('Payment successful\nPaid to: Cafe\nUPI transaction ID: 123456789012')).toMatchObject({amount:null}));
 it('does not guess from an unmarked amount line when the rupee symbol may have become a digit',()=>expect(parseReceiptText('PhonePe\nTransaction Successful\n3420.50\nPaid to: South Indian Cafe')).toMatchObject({amount:null,category:'food'}));
 it('does not invent categories',()=>expect(parseReceiptText('Payment successful\n₹500\nPaid to: Sam')).toMatchObject({amount:500,category:null}));
 it('does not leak UPI ID into note',()=>expect(parseReceiptText('Payment successful\n₹500\nPaid to: sam@bank\nNote: Coffee')).toMatchObject({merchant:null,note:'Coffee',category:'food'}));
});
