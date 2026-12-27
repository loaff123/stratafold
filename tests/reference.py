"""Independent exhaustive audit of small instances using Python's standard library."""
import json
import subprocess
import sys
from copy import deepcopy
from fractions import Fraction
from functools import cache
from pathlib import Path
from random import Random

SEED = 830219
ROOT = Path(__file__).resolve().parents[1]
BELL = [1, 1, 2, 5, 15, 52, 203, 877, 4140]


def require(ok, reason):
    if not ok:
        raise AssertionError(reason)


@cache
def partitions(n):
    """Place the last row in each existing block or its own new block."""
    if not n:
        return ((),)
    result = []
    for groups in partitions(n - 1):
        result.append(groups + ((n - 1,),))
        for i, block in enumerate(groups):
            result.append(groups[:i] + (block + (n - 1,),) + groups[i + 1:])
    require(len(result) == len(set(result)) == BELL[n], 'partition generator')
    return tuple(result)


def exhaustive(case):
    """Retain every tied optimum, canonicalized by the first element in each group."""
    rows = case['rows']
    total = sum(a + b for _, _, a, _, b in rows)

    @cache
    def term(block):
        if case['ordered'] and block[-1] - block[0] + 1 != len(block):
            return None
        if any(i in block and j in block for i, j in case['apart']):
            return None
        x, a, y, b = map(sum, zip(*(rows[i][1:] for i in block)))
        if min(a, b) < case['min']:
            return None
        return Fraction((x * b - y * a) * (a + b), a * b * total)

    levels = {}
    for groups in partitions(len(rows)):
        terms = [term(block) for block in groups]
        if None in terms:
            continue
        value = sum(terms)
        level = levels.setdefault(len(groups), {'count': 0})
        level['count'] += 1
        for side, better in [('low', min), ('high', max)]:
            if side not in level or better(value, level[side][0]) != level[side][0]:
                level[side] = (value, set())
            if value == level[side][0]:
                level[side][1].add(groups)
    term.cache_clear()
    return levels


def ratio(x):
    return f'{x.numerator}/{x.denominator}'


def check(case, expected, actual):
    require(actual['input'] == case, 'input')
    levels = actual['levels']
    require([r['k'] for r in levels] == sorted(expected), 'levels')
    for row in levels:
        k = row['k']
        require(type(k) is int, 'index')
        require(row['count'] == str(expected[k]['count']), 'count')
        for side in ['low', 'high']:
            value, ties = expected[k][side]
            require(row[side]['value'] == ratio(value), 'value')
            blocks = row[side]['groups']
            require(isinstance(blocks, list) and len(blocks) == k, 'blocks')
            require(all(isinstance(g, list) and g and all(type(i) is int for i in g)
                        for g in blocks), 'indices')
            key = tuple(sorted(tuple(sorted(group)) for group in blocks))
            require(key in ties, 'witness')


def trace(case, expected, actual):
    rows = case['rows']
    total = sum(r[2] + r[4] for r in rows)
    def contribution(g):
        a, n, b, m = map(sum, zip(*(rows[i][1:] for i in g)))
        effect = (Fraction(a, n) - Fraction(b, m)) * Fraction(n + m, total)
        return dict(a=a, n=n, b=b, m=m, contribution=ratio(effect))
    def audit(w):
        terms = list(map(contribution, w['groups']))
        require(terms == w['terms'], 'contribution')
        require(ratio(sum(Fraction(t['contribution']) for t in terms)) == w['value'], 'sum')
    for l in actual['levels']:
        audit(l['low'])
        audit(l['high'])
    all_rows = list(range(len(rows)))
    require(actual['crude'] == contribution(all_rows)['contribution'], 'crude')
    require(actual['separate'] == ratio(sum(Fraction(contribution([i])['contribution'])
                                            for i in all_rows)), 'separate')
    seen = set()
    for w in actual['oneMerge']:
        audit(w)
        i, j = w['pair']
        require(i < j and (i, j) not in seen and [i, j] in w['groups'], 'pair')
        require(not case['ordered'] or j == i+1, 'adjacent')
        require(not any(sorted(g) == [i, j] for g in case['apart']), 'apart')
        require(all(min(t['n'], t['m']) >= case['min'] for t in w['terms']), 'min')
        require(len(w['groups']) == len(rows)-1 and sorted(sum(w['groups'], [])) == all_rows, 'cover')
        seen.add((i, j))
    require(len(seen) == expected.get(len(rows)-1, {}).get('count', 0), 'pair count')
    return len(seen)


def fixture(case, expected):
    levels = []
    for k, ref in sorted(expected.items()):
        row = {'k': k, 'count': str(ref['count'])}
        for side in ['low', 'high']:
            value, ties = ref[side]
            row[side] = {'value': ratio(value), 'groups': list(map(list, min(ties)))}
        levels.append(row)
    return {'input': deepcopy(case), 'levels': levels}


def tied(**overrides):
    return dict({'rows': [[s, 0, 1, 0, 1] for s in 'ABCD'],
                 'apart': [], 'ordered': False, 'min': 1}, **overrides)


def varied():
    return {'rows': [['A', 0, 10, 0, 10], ['B', 1, 1, 0, 1], ['C', 0, 1, 0, 10]],
            'apart': [], 'ordered': False, 'min': 1}


def negatives():
    tests = [
        (tied(), 'input', lambda obj, r: obj['input'].update(min=2)),
        (tied(), 'levels', lambda obj, r: obj['levels'].pop()),
        (tied(), 'levels', lambda obj, r: obj['levels'].reverse()),
        (tied(), 'count', lambda obj, r: r.update(count='8')),
        (tied(), 'index', lambda obj, r: r.update(k=2.0)),
        (tied(), 'value', lambda obj, r: r['low'].update(value='1/99999999999999999')),
        (tied(), 'value', lambda obj, r: r['high'].update(value='0/2')),
        (tied(), 'blocks', lambda obj, r: r['low'].update(groups=[[0, 1, 2, 3]])),
        (tied(), 'indices', lambda obj, r: r['low'].update(groups=[[False, 1], [2, 3]])),
        (tied(), 'witness', lambda obj, r: r['high'].update(groups=[[0, 1], [1, 2]])),
        (tied(min=2), 'witness', lambda obj, r: r['low'].update(groups=[[0], [1, 2, 3]])),
        (tied(apart=[[0, 1]]), 'witness', lambda obj, r: r['high'].update(groups=[[0, 1], [2, 3]])),
        (tied(ordered=True), 'witness', lambda obj, r: r['low'].update(groups=[[0, 2], [1, 3]])),
        (varied(), 'witness', lambda obj, r: r['high'].update(groups=r['low']['groups'])),
    ]
    for case, reason, damage in tests:
        expected = exhaustive(case)
        actual = fixture(case, expected)
        check(case, expected, actual)
        damage(actual, next(r for r in actual['levels'] if r['k'] == 2))
        try:
            check(case, expected, actual)
            if not self_test:
                stats['pairs'] += trace(case, expected, actual)
        except AssertionError as err:
            require(str(err) == reason, f'wrong negative response {err} for {reason}')
        else:
            raise AssertionError('missed ' + reason)
    return len(tests)


def corpus():
    # Berkeley 1973. Build totals independently from admitted and rejected counts.
    counts = [(512, 313, 89, 19), (353, 207, 17, 8), (120, 205, 202, 391),
              (138, 279, 131, 244), (53, 138, 94, 299), (22, 351, 24, 317)]
    rows = [[s, f, f + g, m, m + r] for s, (m, r, f, g) in zip("ABCDEF", counts)]
    yield {"rows": rows, "min": 1, "ordered": False, "apart": []}
    yield tied()
    yield tied(apart=[[0, 1]], min=2, ordered=True)
    yield tied(apart=[[0, 1], [1, 2], [2, 3]], min=2, ordered=True)
    yield varied()
    yield {'rows': [[s, 999998 - i, 999999 - i, 999997 - i, 999998 - i]
                    for i, s in enumerate('ABCDEFGH')],
           'min': 1, 'ordered': False, 'apart': []}
    yield {'rows': [[s, 1, 1, 1, 1] for s in 'ABCDEFGH'], 'min': 1, 'ordered': False, 'apart': []}
    rng = Random(SEED)
    for i in range(768):
        n = i % 7 + 2
        rows = []
        for j in range(n):
            a, b = rng.randint(1, 18), rng.randint(1, 18)
            rows.append([chr(65 + j), rng.randint(0, a), a, rng.randint(0, b), b])
        density = rng.choice((0, 0, .08, .25, .5, 1))
        apart = [[a, b] for a in range(n) for b in range(a + 1, n) if rng.random() < density]
        yield {'rows': rows, 'apart': apart, 'min': rng.choice((1, 1, 2, 5, 9, 15, 23)),
               'ordered': bool(rng.randrange(2))}


def main():
    cases = list(corpus())
    self_test = sys.argv[1:] == ['--oracle-only']
    stats = {'seed': SEED, 'cases': len(cases), 'ordered': sum(c['ordered'] for c in cases),
             'negative': negatives(), 'oracleOnly': self_test, 'partitions': 0, 'feasible': 0,
             'infeasibleCases': 0, 'levels': 0, 'witnesses': 0, 'pairs': 0}
    if not self_test:
        program = """
        import {solve} from './engine.mjs'
        import {readFileSync} from 'node:fs'
        const results=JSON.parse(readFileSync(0,'utf8')).map(input=>{
          try {return solve(input)} catch(e) {return {error:e.message}}
        })
        console.log(JSON.stringify(results))
        """
        results = json.loads(subprocess.check_output(
            ['node', '--input-type=module', '-e', program], cwd=ROOT,
            input=json.dumps(cases), text=True, timeout=60))
        require(len(results) == len(cases), 'output length')
    for i, case in enumerate(cases):
        expected = exhaustive(case)
        actual = fixture(case, expected) if self_test else results[i]
        try:
            require('error' not in actual, actual.get('error', ''))
            check(case, expected, actual)
            if not self_test:
                stats['pairs'] += trace(case, expected, actual)
        except Exception:
            print(json.dumps({'index': i, 'case': case, 'actual': actual}), file=sys.stderr)
            raise
        stats['partitions'] += BELL[len(case['rows'])]
        stats['feasible'] += sum(r['count'] for r in expected.values())
        stats['infeasibleCases'] += not expected
        stats['levels'] += len(expected)
        stats['witnesses'] += 2 * len(expected)
    print(json.dumps(stats))


if __name__ == '__main__':
    main()
