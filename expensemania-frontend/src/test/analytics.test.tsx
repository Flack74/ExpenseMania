import { beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import AnalyticsPage, { periodTrend } from "@/pages/AnalyticsPage";
import { useAuthStore } from "@/stores/auth";
import { api } from "@/lib/api";
import { monthKeyNow } from "@/lib/date";
import type { AnalyticsSummary } from "@/lib/types";
vi.mock("@/hooks/useCategories",()=>({useCategories:()=>({categories:[]})}));
vi.mock("@/lib/api",()=>({api:{monthlyAnalytics:vi.fn(),yearlyAnalytics:vi.fn(),dashboard:vi.fn()}}));
vi.mock("recharts",async()=>{
  const React=await import("react");
  const c=({children}:{children?:React.ReactNode})=>React.createElement("div",null,children);
  return {ResponsiveContainer:c,Bar:c,BarChart:c,CartesianGrid:c,Legend:c,Tooltip:c,XAxis:c,YAxis:c,ReferenceLine:c};
});
const user={id:"test",name:"Test",email:"test@example.invalid",currencyPreference:"JPY",timezone:"Asia/Tokyo"};
const summary={period:"month",start:"",end:"",expenseTotal:120,incomeTotal:200,netSavings:80,savingsPercentage:.4,expenseCount:2,incomeCount:1,categoryBreakdown:[{category:"Food",total:-20,count:0,percent:0}],incomeDistribution:[{category:"Salary",total:200,count:1,percent:1}],trend:[],insights:["Recorded income exceeds net expenses."],merchantBreakdown:[{merchant:"Cafe & Co.",total:140,count:2}],refundTotal:20} as AnalyticsSummary;
beforeEach(()=>{cleanup();vi.resetAllMocks();useAuthStore.setState({user,loading:false})});
function mount(){const q=new QueryClient({defaultOptions:{queries:{retry:false}}});return render(<QueryClientProvider client={q}><MemoryRouter><AnalyticsPage/></MemoryRouter></QueryClientProvider>)}
it("buckets missing dates faithfully and preserves signed net expense",()=>{
  const trend=periodTrend("month","2028-02",[{period:"2028-02-29",income:0,expense:-10,net:10}]);
  expect(trend).toHaveLength(29);expect(trend[0].expense).toBe(0);expect(trend[28].expense).toBe(-10);
  expect(periodTrend("year","2027",[])).toHaveLength(12);
});
it("loads scoped monthly data then yearly data, shows merchant search and no lifetime dashboard",async()=>{
  vi.mocked(api.monthlyAnalytics).mockResolvedValue(summary);
  vi.mocked(api.yearlyAnalytics).mockResolvedValue({...summary,netSavings:160});
  mount();
  const [year,month]=monthKeyNow(user.timezone).split("-").map(Number);
  await screen.findByText("Cafe & Co.");
  expect(api.monthlyAnalytics).toHaveBeenCalledWith({year,month,timezone:user.timezone,currency:user.currencyPreference});
  expect(screen.getByRole("link",{name:/Cafe & Co./})).toHaveAttribute("href","/history?search=Cafe+%26+Co.");
  expect(screen.getByText("Net credit")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Yearly"}));
  await waitFor(()=>expect(api.yearlyAnalytics).toHaveBeenCalledWith({year,timezone:user.timezone,currency:user.currencyPreference}));
  expect(api.dashboard).not.toHaveBeenCalled();
});
it("does not estimate totals when the selected period fails",async()=>{
  vi.mocked(api.monthlyAnalytics).mockRejectedValue(new Error("sleeping"));
  mount();
  expect(await screen.findByRole("alert")).toHaveTextContent("No totals have been estimated");
  expect(screen.queryByLabelText("Period totals")).not.toBeInTheDocument();
  expect(api.dashboard).not.toHaveBeenCalled();
});
