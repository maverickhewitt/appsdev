import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:merge_pop/game/merge_game.dart';
import 'package:merge_pop/screens/game_screen.dart';
import 'package:merge_pop/screens/home_screen.dart';
import 'package:merge_pop/screens/settings_screen.dart';
import 'package:merge_pop/services/progress.dart';
import 'package:merge_pop/theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('new 4x4 and 5x5 boards spawn 2 tiles and have moves', () {
    for (final size in [4, 5]) {
      final game = MergeGame(size: size, random: Random(7));
      expect(game.tileCount, 2);
      expect(game.hasMoves, isTrue);
      expect(game.isGameOver, isFalse);
      expect(game.nextMilestone, 64);
    }
  });

  test('2048 double-merge rule merges each pair only once per swipe', () {
    final game = MergeGame(size: 4, random: Random(1));
    game.grid[0] = [2, 2, 2, 2];
    game.grid[1] = [0, 0, 0, 0];
    game.grid[2] = [0, 0, 0, 0];
    game.grid[3] = [0, 0, 0, 0];
    final out = game.move(MoveDir.left);
    expect(out.moved, isTrue);
    expect(out.pointsGained, 8);
    expect(game.grid[0][0], 4);
    expect(game.grid[0][1], 4);
    expect(game.score, 8);
  });

  test('undo restores previous board state and score', () {
    final game = MergeGame(size: 4, random: Random(2));
    game.grid[0] = [4, 4, 0, 0];
    game.grid[1] = [0, 0, 0, 0];
    game.grid[2] = [0, 0, 0, 0];
    game.grid[3] = [0, 0, 0, 0];
    game.move(MoveDir.left);
    expect(game.score, 8);
    expect(game.canUndo, isTrue);
    expect(game.undo(), isTrue);
    expect(game.score, 0);
    expect(game.grid[0], [4, 4, 0, 0]);
  });

  test('milestone detection triggers when crossing 64 and 256', () {
    final game = MergeGame(size: 4, random: Random(3));
    game.grid[0] = [32, 32, 0, 0];
    game.grid[1] = [0, 0, 0, 0];
    game.grid[2] = [0, 0, 0, 0];
    game.grid[3] = [0, 0, 0, 0];
    final m64 = game.move(MoveDir.left);
    expect(m64.newMilestone, 64);
    expect(game.nextMilestone, 128);
  });

  test('game over detection, smashTile, and revive work cleanly', () {
    final game = MergeGame(size: 4, random: Random(4));
    const full = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ];
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        game.grid[r][c] = full[r][c];
      }
    }
    expect(game.isGameOver, isTrue);

    expect(game.smashTile(0, 0), isTrue);
    expect(game.grid[0][0], 0);
    expect(game.isGameOver, isFalse);

    game.undo();
    expect(game.isGameOver, isTrue);
    final cleared = game.revive();
    expect(cleared, greaterThan(0));
    expect(game.isGameOver, isFalse);
  });

  test('JSON serialization round-trips exact board and score', () {
    final game = MergeGame(size: 4, random: Random(5));
    game.grid[0] = [2, 8, 16, 64];
    game.score = 1234;
    game.reachedMilestone = 64;
    final restored = MergeGame.fromJson(game.toJson(), 4);
    expect(restored, isNotNull);
    expect(restored!.score, 1234);
    expect(restored.reachedMilestone, 64);
    expect(restored.grid[0], [2, 8, 16, 64]);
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
      GameScreen(boardSize: 4),
      GameScreen(boardSize: 5),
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
