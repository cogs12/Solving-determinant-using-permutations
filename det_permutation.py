"""Determinant using Permutations (Leibniz formula).

det(A) = sum over all permutations p of sgn(p) * a[1][p(1)] * a[2][p(2)] * ... * a[n][p(n)]

Outputs (full working, every permutation, no shortcuts):
  1) Matrix A
  2) Every permutation: inversions, sign, entries, product, signed term, running sum
  3) det(A) = the final running sum
  4) Check by Gaussian elimination (gauss): row-reduce to an upper triangular matrix, det = sign * product of the diagonal
Exact arithmetic (fractions).
"""
from fractions import Fraction as F
from itertools import permutations


class Stopped(Exception):
    """Raised when the user presses Stop."""


def leibniz(A, stop=None):
    """Returns (det, rows). Each row is the full working for one permutation, as display strings:
    [#, sigma, inversion pairs, inversion count, sign, entries and values, product, signed term, running sum].
    If stop (a threading.Event) is set, the calculation is abandoned by raising Stopped."""
    n = len(A)
    total = F(0)
    rows = []
    for k, p in enumerate(permutations(range(n)), 1):
        if stop is not None and stop.is_set():
            raise Stopped
        pairs = [(p[i] + 1, p[j] + 1) for i in range(n) for j in range(i + 1, n) if p[i] > p[j]]
        sign = -1 if len(pairs) % 2 else 1
        factors = [A[i][p[i]] for i in range(n)]
        prod = F(1)
        for v in factors:
            prod *= v
        term = sign * prod
        total += term
        rows.append([
            k, "(" + ", ".join(str(c + 1) for c in p) + ")",
            " ".join(f"({a},{b})" for a, b in pairs) or "none", len(pairs), "+1" if sign > 0 else "-1",
            " · ".join(f"a{i + 1},{p[i] + 1}" for i in range(n)) + " = " + "".join(f"({v})" for v in factors),
            str(prod), str(term), str(total),
        ])
    return total, rows

def gauss(A):
    """Verification by Gaussian elimination in exact arithmetic.
    Row swaps flip the sign; adding a multiple of one row to another changes nothing;
    det = sign * product of the diagonal of the upper triangular matrix.
    Returns a dict with every step (operations and the matrix after each column) as display strings."""
    n = len(A)
    M = [row[:] for row in A]
    sign, swaps, zero_col, steps = 1, 0, None, []
    show = lambda X: [[str(v) for v in r] for r in X]
    for k in range(n - 1):
        p = next((i for i in range(k, n) if M[i][k] != 0), None)
        if p is None:
            zero_col = k + 1
            steps.append({"col": k + 1, "pivot": None, "pivot_row": -1, "matrix": show(M),
                          "ops": [f"Column {k + 1} has no nonzero entry on or below the diagonal, so det(A) = 0."]})
            break
        ops = []
        if p != k:
            M[k], M[p] = M[p], M[k]
            sign, swaps = -sign, swaps + 1
            ops.append(f"Swap R{k + 1} ↔ R{p + 1} (the sign flips)")
        for i in range(k + 1, n):
            if M[i][k] != 0:
                m = M[i][k] / M[k][k]
                M[i] = [M[i][j] - m * M[k][j] for j in range(n)]
                ops.append(f"R{i + 1} ← R{i + 1} - ({m})·R{k + 1}")
        if not ops:
            ops.append("Nothing to eliminate below the pivot.")
        steps.append({"col": k + 1, "pivot": str(M[k][k]), "pivot_row": k, "matrix": show(M), "ops": ops})
    diag = [M[i][i] for i in range(n)]
    det = F(0)
    if zero_col is None:
        det = F(sign)
        for v in diag:
            det *= v
    return {"n": n, "steps": steps, "final": show(M), "diag": [str(v) for v in diag],
            "swaps": swaps, "sign": sign, "zero_col": zero_col, "det": str(det)}