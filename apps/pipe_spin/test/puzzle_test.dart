import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pipe_spin/game/pipe_puzzle.dart';
import 'package:pipe_spin/screens/game_screen.dart';
import 'package:pipe_spin/screens/home_screen.dart';
import 'package:pipe_spin/screens/settings_screen.dart';
import 'package:pipe_spin/services/progress.dart';
import 'package:pipe_spin/theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('rotateMask rotates clockwise and returns to original after 4 turns', () {
    for (var mask = 0; mask < 16; mask++) {
      expect(rotateMask(mask, 0), mask);
      expect(rotateMask(mask, 4), mask);
      expect(rotateMask(rotateMask(mask, 1), 3), mask);
    }
    expect(rotateMask(dirNorth, 1), dirEast);
    expect(rotateMask(dirEast, 1), dirSouth);
    expect(rotateMask(dirSouth, 1), dirWest);
    expect(rotateMask(dirWest, 1), dirNorth);
  });

  test('grid sizes grow cleanly across endless levels', () {
    expect(gridSizeForLevel(1), 4);
    expect(gridSizeForLevel(3), 4);
    expect(gridSizeForLevel(4), 5);
    expect(gridSizeForLevel(10), 6);
    expect(gridSizeForLevel(25), 7);
    expect(gridSizeForLevel(150), 7);
  });

  test('generated levels start scrambled and are always solvable', () {
    for (final level in [1, 2, 3, 4, 7, 12, 24, 50]) {
      final p = generateLevel(level);
      expect(p.solved, isFalse, reason: 'Level $level started already solved');
      expect(p.totalEnds, greaterThanOrEqualTo(2));
      expect(p.tiles[p.sourceRow][p.sourceCol].isSource, isTrue);
      expect(p.tiles[p.sourceRow][p.sourceCol].locked, isTrue);

      // Rotating every tile to its solved orientation must solve the board with 0 leaks.
      for (final row in p.tiles) {
        for (final t in row) {
          final taps = t.tapsToSolve;
          for (var i = 0; i < taps; i++) {
            p.tap(t.row, t.col);
          }
        }
      }
      expect(p.solved, isTrue, reason: 'Level $level failed to solve');
      expect(p.hasLeak, isFalse);
      expect(p.poweredCount, p.size * p.size);
      expect(p.poweredEnds, p.totalEnds);
    }
  });

  test('undo and reset restore previous tile rotations cleanly', () {
    final p = generateLevel(2);
    PipeTile? target;
    for (final row in p.tiles) {
      for (final t in row) {
        if (!t.locked) {
          target = t;
          break;
        }
      }
      if (target != null) break;
    }
    expect(target, isNotNull);
    final before = target!.turns;
    expect(p.tap(target.row, target.col), isTrue);
    expect(target.turns, before + 1);
    expect(p.moves, 1);
    expect(p.undo(), isTrue);
    expect(target.turns, before);
    expect(p.moves, 0);

    p.tap(target.row, target.col);
    p.tap(target.row, target.col);
    expect(p.moves, 2);
    p.reset();
    expect(target.turns, before);
    expect(p.moves, 0);
  });

  test('applyHint locks unsolved tiles and eventually solves any level', () {
    final p = generateLevel(5);
    final rnd = Random(99);
    var guard = 0;
    while (!p.solved && guard < 100) {
      final tile = p.applyHint(rnd);
      expect(tile, isNotNull);
      expect(tile!.hintLocked, isTrue);
      expect(tile.matchesSolved, isTrue);
      guard++;
    }
    expect(p.solved, isTrue);
  });

  testWidgets('all screens render without layout errors on compact viewport', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    await Progress.load();
    tester.view.physicalSize = const Size(1080, 1920);
    tester.view.devicePixelRatio = 3.0; // 360x640 compact phone logical size
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    for (final screen in const <Widget>[
      HomeScreen(),
      GameScreen(),
      SettingsScreen(),
    ]) {
      await tester.pumpWidget(
        MaterialApp(theme: buildTheme(), home: screen),
      );
      await tester.pump(const Duration(milliseconds: 100));
      expect(
        tester.takeException(),
        isNull,
        reason: 'Overflow or error on ${screen.runtimeType}',
      );
    }
  });
}
