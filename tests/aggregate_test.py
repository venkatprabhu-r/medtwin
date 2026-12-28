"""Test the nested aggregate comparison on harmless rounding and changed results."""
from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from train_uncertainty import check

class Consistency(unittest.TestCase):
    def test_roundoff_and_negative_controls(self):
        saved={'interval':[-0.005,0.02]}
        check(saved,{'interval':[-0.005+1e-15,0.02]})
        for changed in [[-0.005],[-0.006,0.02],[-0.005,float("nan")],[0.02,-0.005]]:
            with self.assertRaises(AssertionError):
                check(saved,{'interval':changed})
if __name__=='__main__':
    unittest.main()
