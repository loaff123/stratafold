// Counts from UCBAdmissions, fall 1973. Left is female, right is male.
export const examples = {
  berkeley: {
    rows: [
      ['A', 89, 108, 512, 825],
      ['B', 17, 25, 353, 560],
      ['C', 202, 593, 120, 325],
      ['D', 131, 375, 138, 417],
      ['E', 94, 393, 53, 191],
      ['F', 24, 341, 22, 373],
    ],
    min: 1,
    ordered: false,
    apart: [],
  },
  workshop: {
    rows: [
      ['08:00', 6, 12, 21, 38],
      ['09:00', 8, 17, 5, 10],
      ['10:00', 10, 19, 7, 12],
      ['11:00', 10, 21, 3, 6],
      ['12:00', 33, 48, 5, 8],
      ['13:00', 23, 30, 6, 9],
      ['14:00', 41, 52, 8, 11],
      ['15:00', 22, 28, 5, 6],
    ],
    min: 10,
    ordered: true,
    apart: [[2, 4]],
  },
  sparse: {
    rows: [
      ['East', 3, 4, 0, 2],
      ['West', 1, 2, 9, 13],
      ['South', 7, 10, 1, 3],
      ['North', 0, 3, 6, 9],
      ['Central', 10, 11, 2, 4],
    ],
    min: 6,
    ordered: false,
    apart: [
      [0, 1],
      [2, 3],
    ],
  },
}
