"""Self-contained tests for the retrospective comparison. No source data required."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'clinical'))
from reference_pk import compare, curve, forecast, PARAMETERS

class ReferenceTest(unittest.TestCase):
    def test_no_late_values_in_fit(self):
        for drug in PARAMETERS:
            obs=[(t,125*curve(drug,t)) for t in [1,2,4,6,9,22]]
            r=compare(drug,obs)
            self.assertAlmostEqual(r['mae'],0)
            perturbed=[(t,v+50 if t>4 else v) for t,v in obs]
            self.assertAlmostEqual(compare(drug,perturbed)['bias'],-50)
    def test_rejects_future_observation(self):
        with self.assertRaises(ValueError):
            forecast('apixaban',[(6,100)],[8])
        with self.assertRaises(ValueError):
            forecast('dabigatran',[(4,100)],[4])
if __name__=='__main__':
    unittest.main()
