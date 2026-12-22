import { clamp, mix, seg, smooth, smoother } from './kit.js';
import { HELIX } from './worlds/spiral.js';

// The camera script. Each entry is [start, blend, shot], where shot(u, ball) returns
// [camera x, y, z, target x, y, z, field of view]. Every shot fades in over the one before, so the take never cuts.
export function cameraScript({ portrait, nameWidth, ballAt }) {
  const d = (nameWidth * 0.57) / (Math.tan((19 * Math.PI) / 180) * 1.6 * (portrait ? 0.6 : 1)),
    // On tall screens the name sits high in the frame, clear of the words under it.
    name = portrait ? [0, 7.2, d, 0, -2.2, 0, 38] : [0, 4.4, d, 0, 1.6, 0, 38],
    rest = ballAt(-1);
  const shots = [
    // The opening looks down on the tiles. Then the camera falls straight through them and lifts its eyes to the name.
    [
      -1,
      0,
      (u, b) => {
        const fall = smooth(seg(u, -0.93, -0.05)),
          look = smooth(seg(u, -0.56, -0.05));
        return [
          mix(rest.x, name[0], fall),
          mix(rest.y + 31, name[1], fall),
          mix(rest.z + 16, name[2], fall),
          mix(rest.x, name[3], look),
          mix(b.y, name[4], look),
          mix(rest.z, name[5], look),
          name[6],
        ];
      },
    ],
    [
      0.08,
      0.2,
      (u, b) => [
        b.x - 2.6,
        mix(2, 1.35, seg(u, 0.1, 0.4)),
        b.z + 8.2,
        0.5 + b.x * 0.3,
        2.9,
        b.z - 9,
        mix(40, 56, seg(u, 0.2, 0.42)),
      ],
    ],
    [
      0.405,
      0.09,
      (u) => {
        const k = smooth(seg(u, 0.4, 0.84)),
          a = mix(-0.3, 2.62, k),
          R = mix(13, 25, k);
        return [Math.sin(a) * R, mix(1.4, 10, k), -7 + Math.cos(a) * R, 0, 4.4, -8, 50];
      },
    ],
    [0.77, 0.13, () => [4.5, 12, -21, 0, 0, -35, 46]],
    [0.89, 0.11, (u, b) => [0, b.y + 12, -33.4, 0, b.y - 3, -36.8, 54]],
    [1.065, 0.1, () => [-9, -30.5, -11, 1, -33.2, -50, 42]],
    [1.24, 0.2, () => [13, -37.5, -19, 1.5, -33, -52, 44]],
    [1.5, 0.22, () => [-10, -35, -18, 0.9, -32, -56, 43]],
    [1.75, 0.13, (u) => [0, -33, mix(-33, -54, smooth(seg(u, 1.78, 2))), 0, -33, -75, mix(44, 58, seg(u, 1.8, 2))]],
    [
      1.95,
      0.09,
      (u, b) => {
        const f = ballAt(u + 0.03);
        return [
          b.x * 0.75,
          b.y + mix(5.4, 2.7, smooth(seg(u, 2.06, 2.17))),
          b.z + 9.6,
          mix(b.x, f.x, 0.7),
          f.y + 0.4,
          f.z - 5,
          60,
        ];
      },
    ],
    [
      2.51,
      0.12,
      (u) => {
        const z = mix(-243.5, -257, smooth(seg(u, 2.72, 2.84)));
        return [-37, -29.5, z + 2, 1, -32.4, z, 46];
      },
    ],
    [2.8, 0.11, (u, b) => [b.x * 0.5, b.y + 1.7, b.z + 9.4, 0, -30, -296, 56]],
    [
      3.05,
      0.09,
      (u) => {
        const a = mix(0.1, -0.98, smooth(seg(u, 3.05, 3.33))) + mix(0, 1.12, smooth(seg(u, 3.38, 3.7))),
          R = mix(44, 47, seg(u, 3.3, 3.7));
        return [
          Math.sin(a) * R,
          -31 + Math.sin(seg(u, 3.05, 3.7) * Math.PI) * -7,
          -331 + Math.cos(a) * R,
          0,
          -31.4,
          -331,
          45,
        ];
      },
    ],
    [3.72, 0.1, () => [0, -14, -294, 0, -36, -319, 48]],
    [3.82, 0.1, (u, b) => [0, b.y + 12, -313.6, 0, b.y - 3, -316.8, 54]],
    [
      4.055,
      0.05,
      (u, b) => {
        const k = seg(u, 4.08, 4.9) * 0.95,
          a = Math.PI / 2 + k * HELIX.turns * Math.PI * 2 - 0.1;
        return [
          Math.cos(a) * 26,
          b.y + 4.6,
          HELIX.c.z + Math.sin(a) * 26,
          Math.cos(a) * 1,
          b.y + 1.5,
          HELIX.c.z + Math.sin(a),
          43,
        ];
      },
    ],
    [4.875, 0.06, (u, b) => [0, b.y + 12, -314.4, 0, b.y - 3, -316.4, 54]],
    [
      5.06,
      0.15,
      (u) => {
        const k = seg(u, 5.1, 5.5);
        return [mix(9, -9, k), mix(-131, -134, k), -279, 0, -149, -322, 46];
      },
    ],
    [5.46, 0.24, (u) => (portrait ? [0, -62, -296, 0, -150, -330, 46] : [0, -88, -272, 0, -152, -332, 44])],
  ];
  return (u, b) => {
    let v = null;
    for (const [s, x, f] of shots) {
      if (u < s) break;
      const n = f(u, b);
      if (!v) {
        v = n;
        continue;
      }
      const k = x ? smoother(clamp((u - s) / x)) : 1;
      v = v.map((a, i) => mix(a, n[i], k));
    }
    return v;
  };
}
