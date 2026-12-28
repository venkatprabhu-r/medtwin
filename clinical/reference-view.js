import result from './reference-pk.json' with {type:'json'};
import {esc} from '../case-view.js';
const papers={'Delavenne 2013':'23210726','Bouhajib 2019':'31652461','Frost 2013':'22759198'};
export function referenceTable(){
 return '<h3>Published concentration profiles</h3><p>Exploratory comparison only. Each teaching curve was scaled using observed plasma concentrations through hour 4. Later samples through hour 48 tested the fit. Last value repeats the hour-4 reading. Decay applies the reference half-life from that reading. Errors are mean absolute errors in ng/mL. Lower is better.</p>'+
 '<div class="studyScroll"><table class="evidenceTable"><thead><tr><th>Study</th><th>Profiles</th><th>Samples</th><th>PK error</th><th>Last value</th><th>Decay</th><th>PK bias</th></tr></thead><tbody>'+
 result.results.map(d=>'<tr><td><a rel="noopener noreferrer" target="_blank" href="https://pubmed.ncbi.nlm.nih.gov/'+papers[d.source]+'/">'+esc(d.source)+'</a><br>'+esc(d.drug)+'</td><td>'+d.profiles+' '+esc(d.level)+'</td><td>'+d.samples+'</td><td>'+d.mae.toFixed(2)+'</td><td>'+d.lastValue.toFixed(2)+'</td><td>'+d.decay.toFixed(2)+'</td><td>'+d.bias.toFixed(2)+'</td></tr>').join('')+
 '</tbody></table></div><p>Positive bias means overprediction on average. The measured profiles expose limitations of the simple curve. Group means and individual traces cannot be pooled as patients. These checks do not evaluate the neural network, prescribing or clinical outcomes.</p>';
}
