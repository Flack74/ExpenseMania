import {describe,it,expect} from 'vitest';
import {parseExpenseCsv} from './expenseCsv';
const header='Date,Category,Merchant,Note,Amount,Currency,Payment method,Tags,Type\r\n';
const valid='2026-12-31,Food,"Cafe, South","Lunch with ""team""",250.50,INR,UPI,"work; lunch",expense';
describe('CSV expense preview',()=>{
 it('handles exported UTF-8 BOM, quotes, commas and tags',()=>expect(parseExpenseCsv('\uFEFF'+header+valid)[0].expense).toMatchObject({date:'2026-12-31',category:'food',merchant:'Cafe, South',note:'Lunch with "team"',amount:250.5,tags:['work','lunch'],kind:'expense'}));
 it('accepts transfer rows without treating them as expenses',()=>expect(parseExpenseCsv(header+valid.replace(/expense$/,'transfer'))[0].expense.kind).toBe('transfer'));
 it.each([['unknown category',valid.replace('Food','Mystery')],['invalid date',valid.replace('2026-12-31','2026-02-30')],['ambiguous date',valid.replace('2026-12-31','12/11/2026')],['negative amount',valid.replace('250.50','-250.50')],['fractional precision',valid.replace('250.50','250.123')],['spreadsheet formula',valid.replace('"Cafe, South"','"=SUM(1,2)"')],['unknown type',valid.replace(/expense$/,'income')]])('rejects %s',(_,row)=>expect(parseExpenseCsv(header+row)[0].expense).toBeNull());
 it('rejects duplicate rows',()=>expect(parseExpenseCsv(header+valid+'\n'+valid)[1].error).toContain('Duplicate'));
 it('does not accept malformed CSV',()=>expect(()=>parseExpenseCsv(header+'"unclosed')).toThrow());
 it('allows quoted multiline notes',()=>expect(parseExpenseCsv(header+valid.replace('Lunch with ""team""','Line 1\nLine 2'))[0].expense.note).toBe('Line 1\nLine 2'));
});
