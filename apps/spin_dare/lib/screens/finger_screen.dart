import 'dart:math';

import 'package:flutter/scheduler.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/finger_chooser.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/art.dart';
import '../widgets/common.dart';
import '../widgets/confetti.dart';

/// Multi-touch chooser. No banner here on purpose: many fingers rest on this
/// screen and would tap an ad by accident.
class FingerScreen extends StatefulWidget {
  const FingerScreen({super.key, this.rng});
  final Random? rng;

  @override
  State<FingerScreen> createState() => _FingerScreenState();
}

class _FingerScreenState extends State<FingerScreen>
    with SingleTickerProviderStateMixin {
  late final _chooser = FingerChooser(
    rng: widget.rng,
    winners: Progress.instance.winners,
  );
  late final Ticker _ticker = createTicker(_onTick);
  final _frame = _Clock();

  // The ticker restarts from zero each time, so add up.
  Duration _base = Duration.zero;
  Duration _resultAt = Duration.zero;
  int _burst = 0;
  int _shownSecond = 0;

  static const _reveal = Duration(milliseconds: 600);

  @override
  void initState() {
    super.initState();
    showHelpOnce(this, HelpTopic.fingers);
  }

  @override
  void dispose() {
    _ticker.dispose();
    _frame.dispose();
    super.dispose();
  }

  void _run() {
    if (_ticker.isActive) return;
    _base = _frame.now;
    _ticker.start();
  }

  void _onTick(Duration elapsed) {
    final now = _base + elapsed;
    _frame.set(now);
    if (_chooser.tick(now)) {
      _resultAt = now;
      Fx.play(Sfx.win);
      Fx.heavy();
      setState(() => _burst++);
      return;
    }
    switch (_chooser.phase) {
      case ChooserPhase.countdown:
        final s = _chooser.secondsLeft(now);
        if (s != _shownSecond) {
          setState(() => _shownSecond = s);
          Fx.play(Sfx.tick);
          Fx.light();
        }
      case ChooserPhase.waiting:
        _ticker.stop();
      case ChooserPhase.result:
        if (now - _resultAt > _reveal) _ticker.stop();
    }
  }

  void _changed() {
    _shownSecond = 0;
    if (_chooser.phase == ChooserPhase.countdown) _run();
    _frame.bump();
    setState(() {});
  }

  String get _hint {
    switch (_chooser.phase) {
      case ChooserPhase.waiting:
        if (_chooser.fingers.isEmpty) {
          return 'Everyone: hold one finger\non the screen';
        }
        final need = _chooser.fingersNeeded - _chooser.fingers.length;
        return 'Waiting for $need more ${need == 1 ? 'finger' : 'fingers'}';
      case ChooserPhase.countdown:
        return 'Hold still!';
      case ChooserPhase.result:
        return _chooser.winners == 1 ? 'Chosen!' : 'These are chosen!';
    }
  }

  @override
  Widget build(BuildContext context) {
    final phase = _chooser.phase;
    return Scaffold(
      body: CarnivalBackground(
        child: SafeArea(
          child: Column(
            children: [
              const ScreenHeader(
                title: 'Finger Chooser',
                actions: [HelpButton(HelpTopic.fingers)],
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 6, 18, 14),
                child: Row(
                  children: [
                    const Text(
                      'Pick',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: ChoiceRow<int>(
                        options: const {1: '1', 2: '2', 3: '3', 4: '4'},
                        value: _chooser.winners,
                        onChanged: (n) {
                          if (phase == ChooserPhase.result) _chooser.reset();
                          Progress.instance.winners = n;
                          _chooser.setWinners(n, _frame.now);
                          _changed();
                        },
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(10, 0, 10, 16),
                  child: Listener(
                    key: const ValueKey('pad'),
                    behavior: HitTestBehavior.opaque,
                    onPointerDown: (e) {
                      _chooser.down(
                        e.pointer,
                        e.localPosition.dx,
                        e.localPosition.dy,
                        _frame.now,
                      );
                      Fx.play(Sfx.pop);
                      Fx.light();
                      _changed();
                    },
                    onPointerMove: (e) {
                      _chooser.move(
                        e.pointer,
                        e.localPosition.dx,
                        e.localPosition.dy,
                      );
                      _frame.bump();
                    },
                    onPointerUp: (e) {
                      _chooser.up(e.pointer, _frame.now);
                      _changed();
                    },
                    onPointerCancel: (e) {
                      _chooser.up(e.pointer, _frame.now);
                      _changed();
                    },
                    child: GamePanel(
                      padding: EdgeInsets.zero,
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(24),
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            Center(
                              child: Padding(
                                padding: const EdgeInsets.all(16),
                                child: FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Column(
                                    children: [
                                      if (phase == ChooserPhase.countdown)
                                        OutlinedText(
                                          '${_chooser.secondsLeft(_frame.now)}',
                                          size: 110,
                                          color: AppColors.sunshine,
                                        )
                                      else if (_chooser.fingers.isEmpty)
                                        const Icon(
                                          Icons.fingerprint_rounded,
                                          size: 110,
                                          color: AppColors.sunshine,
                                        ),
                                      OutlinedText(_hint, size: 26),
                                      if (phase == ChooserPhase.result)
                                        const Padding(
                                          padding: EdgeInsets.only(top: 8),
                                          child: Text(
                                            'Let go, then touch to play again',
                                            style: TextStyle(
                                              fontSize: 17,
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            RepaintBoundary(
                              child: CustomPaint(
                                painter: _FingersPainter(
                                  _chooser,
                                  _frame,
                                  () =>
                                      ((_frame.now - _resultAt).inMilliseconds /
                                              _reveal.inMilliseconds)
                                          .clamp(0.0, 1.0),
                                ),
                              ),
                            ),
                            ConfettiLayer(burst: _burst),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Clock extends ChangeNotifier {
  Duration now = Duration.zero;
  void set(Duration t) {
    now = t;
    notifyListeners();
  }

  void bump() => notifyListeners();
}

class _FingersPainter extends CustomPainter {
  _FingersPainter(this.chooser, this.clock, this.reveal)
    : super(repaint: clock);

  final FingerChooser chooser;
  final _Clock clock;
  final double Function() reveal;

  @override
  void paint(Canvas canvas, Size size) {
    final done = chooser.phase == ChooserPhase.result;
    final t = done ? Curves.easeOutBack.transform(reveal()) : 0.0;
    final progress = chooser.progress(clock.now);
    // Bigger than a fingertip, so the ring shows around it.
    final base = min(58.0, size.shortestSide * 0.16);
    final beat = 1 + 0.06 * sin(clock.now.inMilliseconds / 90) * progress;
    for (final f in chooser.fingers) {
      final won = chooser.chosen.contains(f.id);
      final grow = !done
          ? beat
          : won
          ? 1 + 0.35 * t
          : 1 - 0.45 * t;
      paintFinger(
        canvas,
        Offset(f.x, f.y),
        base * grow,
        AppColors.people[f.color % AppColors.people.length],
        chosen: won,
        progress: progress,
        alpha: done && !won ? 1 - 0.55 * t.clamp(0.0, 1.0) : 1,
      );
    }
  }

  @override
  bool shouldRepaint(_FingersPainter old) => old.chooser != chooser;
}
