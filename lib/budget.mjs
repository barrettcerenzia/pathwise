import {budgets} from './state-costs.mjs';

export function stateBudget(state='Washington'){
  return {...(budgets[state]??budgets.Washington)};
}

export function changeBudget(path,state=path.state??'Washington',useMedian=path.useMedian){
  if(useMedian){
    return {...path,state,useMedian:true,expenses:stateBudget(state),
      customExpenses:path.useMedian?path.customExpenses:path.expenses};
  }
  return {...path,state,useMedian:false,expenses:path.customExpenses??path.expenses};
}

export function loadBudget(path){
  if(path.useMedian===true)return changeBudget(path);
  if(path.useMedian===false)return path;
  // Older blank paths had no cost estimate. Keep existing nonzero budgets.
  if(Object.values(path.expenses).every(v=>v===0))return changeBudget(path,path.state,true);
  return {...path,useMedian:false};
}
