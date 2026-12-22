import {test} from "node:test";
import assert from "node:assert/strict";
import {extract} from "../scripts/filing-import.mjs";
const source="https://www.sec.gov/Archives/edgar/data/100/000000010025000001/acme.htm";
const rows=[
 ["2021-09-26","2022-09-24",110],["2022-09-25","2023-09-30",105],["2023-10-01","2024-09-28",115],
 ["2024-07-01","2024-09-28",42]
].map(([start,end,n])=>({start,end,val:n*1e6,fy:2024,filed:"2024-11-01",form:"10-K/A",accn:"0000000100-25-000001"}));
const read=entries=>extract({cik:100,facts:{"us-gaap":{Sales:{units:{USD:entries}}}}},{cik:"100"},source,"Sales");
test("keeps the selected amendment, handles a 53-week year and excludes a quarter",()=>{
 const result=read([...rows,{...rows[0],accn:"different",val:0}]);
 assert.deepEqual(result.sales,[110,105,115]);assert.equal(result.income,null);
});
test("rejects gaps and inconsistent duplicates",()=>{
 assert.throws(()=>read(rows.slice(1)));
 assert.throws(()=>read([...rows,{...rows[1],val:37}]));
});
