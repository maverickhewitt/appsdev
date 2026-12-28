import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:spin_dare/game/spin_physics.dart';
import 'package:spin_dare/game/wheel.dart';
import 'package:spin_dare/game/wheel_themes.dart';
import 'package:spin_dare/widgets/spin_wheel.dart';

void main() {
  group('physics', () {
    test('stops exactly at the target, always slowing down', () {
      for (final d in [0.5, 7.0, 25.0, 50.0, -7.0, -42.0]) {
        final m = SpinMotion(1.2, d);
        final T = m.duration;
        expect(m.angleAt(T - 1e-6), closeTo(1.2 + d, 1e-4));
        expect(m.angleAt(T), 1.2 + d);
        expect(m.speedAt(T - 1e-6), closeTo(0, 1e-4));
        var speed = double.infinity, angle = 1.2;
        for (var t = 0.0; t < T; t += T / 200) {
          expect(m.speedAt(t), lessThan(speed));
          expect((m.angleAt(t) - angle) * d.sign, greaterThanOrEqualTo(-1e-9));
          speed = m.speedAt(t);
          angle = m.angleAt(t);
        }
      }
    });

    test('obeys dw/dt = -(friction + drag * w)', () {
      final m = SpinMotion(0, 30);
      const h = 1e-4;
      for (var t = 0.1; t < m.duration - 0.1; t += 0.3) {
        final w = (m.angleAt(t + h) - m.angleAt(t - h)) / (2 * h);
        expect(w, closeTo(m.speedAt(t), 1e-3));
        final a = (m.speedAt(t + h) - m.speedAt(t - h)) / (2 * h);
        expect(a, closeTo(-(SpinMotion.friction + SpinMotion.drag * w), 1e-2));
      }
    });

    test('spins last a fun but short time', () {
      for (var turns = 3; turns <= 8; turns++) {
        expect(SpinMotion(0, turns * tau).duration, inInclusiveRange(2.5, 8.0));
      }
    });
  });

  group('winner', () {
    test('is the slice drawn under the pointer', () {
      for (var n = minSlices; n <= maxSlices; n++) {
        for (var i = 0; i < n; i++) {
          for (final f in [0.08, 0.5, 0.92]) {
            expect(sliceUnderPointer(rotationForSlice(i, f, n), n), i);
            expect(
              sliceUnderPointer(rotationForSlice(i, f, n) + 9 * tau, n),
              i,
            );
          }
        }
      }
    });

    test('is uniform for any start, strength and direction', () {
      final rng = Random(11);
      for (final n in [2, 5, 10, 24]) {
        final hits = List.filled(n, 0);
        const spins = 24000;
        var rot = 0.0;
        for (var s = 0; s < spins; s++) {
          final target = fairWheelTarget(n, rng);
          final dir = s.isEven ? 1 : -1;
          rot = wrap(rot + spinDistance(rot, target, 3 + s % 6, dir));
          expect(sliceUnderPointer(rot, n), sliceUnderPointer(target, n));
          hits[sliceUnderPointer(rot, n)]++;
        }
        final e = spins / n;
        final chi = hits.fold(0.0, (a, h) => a + (h - e) * (h - e) / e);
        // Generous 99.99% bound for n - 1 degrees of freedom.
        expect(chi, lessThan(n - 1 + 5 * sqrt(2.0 * (n - 1)) + 10));
      }
    });

    test('distance goes the asked way and ends at the target', () {
      for (final dir in [1, -1]) {
        for (var a = 0.0; a < tau; a += 0.7) {
          for (var b = 0.0; b < tau; b += 0.9) {
            final d = spinDistance(a, b, 4, dir);
            expect(d.sign, dir);
            expect(d.abs(), inInclusiveRange(4 * tau - 1e-9, 5 * tau));
            final off = wrap(a + d - b);
            expect(min(off, tau - off), lessThan(1e-9));
          }
        }
      }
    });

    test('bottle seats are fair and match the pointing direction', () {
      final rng = Random(3);
      for (var n = 2; n <= 10; n++) {
        final hits = List.filled(n, 0);
        for (var s = 0; s < 4000; s++) {
          final t = fairSeatTarget(n, rng);
          final seat = seatPointedAt(t, n);
          final off = wrap(t - seat * tau / n);
          expect(min(off, tau - off), lessThan(tau / n * 0.36));
          hits[seat]++;
        }
        for (final h in hits) {
          expect(h, closeTo(4000 / n, 5 * sqrt(4000 / n)));
        }
      }
    });
  });

  test('pegs sit on every slice border and click often enough', () {
    for (var n = minSlices; n <= maxSlices; n++) {
      expect(pegCount(n) % n, 0);
      expect(pegCount(n), greaterThanOrEqualTo(12));
    }
    expect(pointerFlap(0.001, 1, 12), 0);
    expect(pointerFlap(tau / 12 - 0.01, 1, 12), greaterThan(0.9));
    expect(pointerFlap(0.01, -1, 12), lessThan(-0.9));
  });

  test('neighbor slices never share a theme color', () {
    for (final t in wheelThemes) {
      for (var n = minSlices; n <= maxSlices; n++) {
        for (var i = 0; i < n; i++) {
          expect(
            t.colorFor(i, n),
            isNot(t.colorFor((i + 1) % n, n)),
            reason: '${t.id} $n $i',
          );
        }
      }
    }
    expect(wheelThemes.where((t) => t.premium), hasLength(4));
  });

  test('presets are valid', () {
    expect(presetWheels.map((w) => w.name), [
      'What to Eat',
      'Movie Night',
      'Who Pays',
      'Chores',
    ]);
    for (final w in [...presetWheels, customStarter]) {
      expect(w.slices.length, inInclusiveRange(minSlices, maxSlices));
      expect({for (final s in w.slices) s.label}, hasLength(w.slices.length));
      for (final s in w.slices) {
        expect(s.label.length, lessThanOrEqualTo(maxLabel));
      }
    }
  });

  test('wheels survive JSON; damaged ones are dropped or repaired', () {
    const w = Wheel(
      id: 'w1',
      name: 'Trips',
      slices: [WheelSlice('Sea', color: 3), WheelSlice('Hills')],
    );
    final back = Wheel.fromJson(w.toJson())!;
    expect(back.toJson(), w.toJson());
    expect(Wheel.fromJson(null), isNull);
    expect(
      Wheel.fromJson({
        'id': 'x',
        'slices': [1, {}],
      }),
      isNull,
    );
    final odd = Wheel.fromJson({
      'id': 'x',
      'slices': [
        {'l': ' a  b ', 'c': 99},
        {'l': 'c' * 80},
      ],
    })!;
    expect(odd.name, 'My wheel');
    expect(odd.slices[0].label, 'a b');
    expect(odd.slices[0].color, isNull);
    expect(odd.slices[1].label, hasLength(maxLabel));
  });
}
