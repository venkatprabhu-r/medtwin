// Local, synthetic-only neural PK forecaster. See train_exposure.py for the
// simulation, held-out design, comparators and mirrored NumPy implementation.
import model from './exposure-net.json' with { type: 'json' };

export const metrics = Object.freeze({...model.metrics});
const {ranges, priorTimes, targetTimes} = model.design;
const inRange = (x, [lo,hi]) => Number.isFinite(x) && x>=lo && x<=hi;
function central(ka,half,t) {
  const ke = Math.LN2/half;
  return ka/(ka-ke)*(Math.exp(-ke*t)-Math.exp(-ka*t));
}

/** Inputs are ka in h^-1, reference and current population half-lives in
 * hours, and normalized observations from a separate simulated earlier
 * episode at reference conditions at 4, 12 and 24 hours. Outputs are
 * central fractions at 24 and 48 hours. Missing or invalid inputs abstain.
 */
export function forecast(ka,refHalf,currentHalf,prior) {
  if (!inRange(ka,ranges.ka) || !inRange(refHalf,ranges.refHalf) ||
      !Number.isFinite(currentHalf) || currentHalf/refHalf < ranges.currentMultiplier[0] ||
      currentHalf/refHalf > ranges.currentMultiplier[1]+Number.EPSILON ||
      !Array.isArray(prior) || prior.length!==3 || !priorTimes.every((_,i)=>inRange(prior[i],[0,1]))) {
    return null;
  }
  const residual = priorTimes.map((t,i)=>prior[i]-central(ka,refHalf,t));
  let x = [1/ka,Math.log(refHalf),currentHalf/refHalf,...residual]
    .map((v,i)=>(v-model.xMean[i])/model.xStd[i]);
  for (const [k,layer] of model.layers.entries()) {
    x = layer.b.map((bias,j)=>{
      let y = bias;
      for (let i=0;i<x.length;i++) y+=x[i]*layer.w[i][j];
      return k===model.layers.length-1?y:Math.tanh(y);
    });
  }
  const pred = targetTimes.map((t,i)=>{
    const y = central(ka,currentHalf,t)+x[i]*model.yStd[i]+model.yMean[i];
    return Math.max(0,Math.min(1,y));
  });
  pred[1]=Math.min(pred[1],pred[0]);
  return pred;
}
