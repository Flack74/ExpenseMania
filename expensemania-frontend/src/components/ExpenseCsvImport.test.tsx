import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {describe,it,expect,vi,beforeEach} from 'vitest';
import {ExpenseCsvImport} from './ExpenseCsvImport';
import {api} from '@/lib/api';
vi.mock('@/lib/api',()=>({api:{duplicateExpenses:vi.fn(),createExpense:vi.fn()}}));
const duplicate=vi.mocked(api.duplicateExpenses),create=vi.mocked(api.createExpense);
const csv='Date,Category,Merchant,Note,Amount,Currency,Payment method,Tags,Type\n2026-12-30,Food,Cafe,Lunch,100,INR,UPI,,expense\n2026-12-31,Food,Cafe,Dinner,200,INR,UPI,,expense';
async function preview(){
 fireEvent.click(screen.getByRole('button',{name:'Import CSV'}));
 const file=new File([csv],'fake.csv',{type:'text/csv'});Object.defineProperty(file,'text',{value:async()=>csv});
 fireEvent.change(screen.getByLabelText('Choose CSV file'),{target:{files:[file]}});
 await screen.findByText('2 valid · 0 rejected');
}
describe('CSV import confirmation and duplicate handling',()=>{
 beforeEach(()=>{vi.resetAllMocks();});
 it('does not call the API until the reviewed rows are confirmed; skips duplicates',async()=>{
  duplicate.mockResolvedValueOnce([{id:'fake-existing'} as never]).mockResolvedValueOnce([]);
  create.mockResolvedValue({id:'fake-created'} as never);
  const refresh=vi.fn();render(<ExpenseCsvImport onImported={refresh}/>);
  await preview();expect(duplicate).not.toHaveBeenCalled();expect(create).not.toHaveBeenCalled();
  expect(screen.getByRole('button',{name:'Import 2 valid rows'})).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'Import 2 valid rows'}));
  await screen.findByText(/1 imported · 1 possible duplicates skipped/);
  expect(create).toHaveBeenCalledTimes(1);expect(create.mock.calls[0][0].amount).toBe(200);expect(refresh).toHaveBeenCalled();
 });
 it('stops on the first error and never retries automatically',async()=>{
  duplicate.mockResolvedValue([]);create.mockRejectedValueOnce(Error('Synthetic network failure'));
  render(<ExpenseCsvImport/>);await preview();fireEvent.click(screen.getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'Import 2 valid rows'}));
  await screen.findByRole('alert');await waitFor(()=>expect(create).toHaveBeenCalledTimes(1));
  expect(duplicate).toHaveBeenCalledTimes(1);expect(screen.getByText(/2 remaining\/unconfirmed/)).toBeInTheDocument();
 });
});
