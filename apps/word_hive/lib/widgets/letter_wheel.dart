import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../services/feedback.dart';
import '../theme.dart';
import 'pieces.dart';

/// Letters on a honeycomb ring: swipe across them to spell a word, tap the
/// middle to shuffle.
class LetterWheel extends StatefulWidget {
  const LetterWheel({
    super.key,
    required this.letters,
    required this.enabled,
    required this.onChanged,
    required this.onWord,
    required this.onShuffle,
  });

  /// The current order; the wheel animates when it changes.
  final String letters;
  final bool enabled;

  /// The letters under the finger so far.
  final ValueChanged<String> onChanged;

  /// A finished swipe with the places (global) its letters lie at.
  final void Function(String word, List<Offset> from) onWord;
  final VoidCallback onShuffle;

  @override
  State<LetterWheel> createState() => LetterWheelState();
}

/// Positions of [n] letters on a wheel of [size], and their hexagons' radius.
({List<Offset> centers, double radius}) wheelLayout(Size size, int n) {
  final side = size.shortestSide;
  final r =
      side *
      (n < 6
          ? 0.155
          : n == 6
          ? 0.145
          : 0.132);
  final ring = side / 2 - r * 1.32;
  return (
    centers: [
      for (var i = 0; i < n; i++)
        size.center(Offset.zero) +
            Offset(sin(i * 2 * pi / n), -cos(i * 2 * pi / n)) * ring,
    ],
    radius: r,
  );
}

class _Trail extends ChangeNotifier {
  final picked = <int>[];
  Offset? finger;
  void changed() => notifyListeners();
}

class LetterWheelState extends State<LetterWheel>
    with SingleTickerProviderStateMixin {
  final _trail = _Trail();
  late final _mix = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 380),
    value: 1,
  );

  /// Slot each letter came from in the last shuffle.
  late List<int> _from = List.generate(widget.letters.length, (i) => i);
  int? _pointer;
  bool _onHub = false;
  Size _size = Size.zero;

  @override
  void didUpdateWidget(LetterWheel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget.enabled) _clear();
    if (oldWidget.letters == widget.letters) return;
    _clear();
    final free = List.generate(oldWidget.letters.length, (i) => i);
    _from = [];
    for (var i = 0; i < widget.letters.length; i++) {
      final slot = free.indexWhere(
        (k) => oldWidget.letters[k] == widget.letters[i],
      );
      _from.add(slot < 0 ? i : free.removeAt(slot));
    }
    _mix.forward(from: 0);
  }

  @override
  void dispose() {
    _mix.dispose();
    _trail.dispose();
    super.dispose();
  }

  void _clear() {
    _pointer = null;
    _onHub = false;
    _trail
      ..picked.clear()
      ..finger = null
      ..changed();
  }

  String get _word => _trail.picked.map((i) => widget.letters[i]).join();

  void _touch(Offset p) {
    final (:centers, :radius) = wheelLayout(_size, widget.letters.length);
    final hit = centers.indexWhere((c) => (c - p).distance < radius * 1.02);
    final picked = _trail.picked;
    if (hit < 0) return;
    if (picked.length > 1 && picked[picked.length - 2] == hit) {
      picked.removeLast(); // Going back takes the last letter off again.
      Fx.light();
    } else if (!picked.contains(hit)) {
      picked.add(hit);
      Fx.light();
      Fx.play(Sfx.tick, volume: 0.5);
    } else {
      return;
    }
    widget.onChanged(_word);
  }

  void _down(PointerDownEvent e) {
    if (!widget.enabled || _pointer != null || _mix.isAnimating) return;
    _pointer = e.pointer;
    _onHub =
        (e.localPosition - _size.center(Offset.zero)).distance <
        _size.shortestSide * 0.13;
    _trail.finger = e.localPosition;
    _touch(e.localPosition);
    _trail.changed();
  }

  void _move(PointerMoveEvent e) {
    if (e.pointer != _pointer) return;
    // Fast swipes skip far between events; look along the way too.
    final last = _trail.finger ?? e.localPosition;
    final steps = max(1, ((e.localPosition - last).distance / 8).ceil());
    for (var i = 1; i <= steps; i++) {
      _touch(Offset.lerp(last, e.localPosition, i / steps)!);
    }
    _trail
      ..finger = e.localPosition
      ..changed();
  }

  void _up(PointerUpEvent e) {
    if (e.pointer != _pointer) return;
    final word = _word;
    final tappedHub =
        _onHub &&
        word.isEmpty &&
        (e.localPosition - _size.center(Offset.zero)).distance <
            _size.shortestSide * 0.13;
    final box = context.findRenderObject()! as RenderBox;
    final centers = wheelLayout(_size, widget.letters.length).centers;
    final from = [for (final i in _trail.picked) box.localToGlobal(centers[i])];
    _clear();
    if (tappedHub) {
      widget.onShuffle();
    } else {
      // Also for an empty word, so the preview is cleared.
      widget.onWord(word, from);
    }
  }

  void _cancel(PointerCancelEvent e) {
    if (e.pointer != _pointer) return;
    _clear();
    widget.onChanged('');
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      _size = box.biggest;
      return Semantics(
        label:
            'Letter wheel: ${widget.letters.toUpperCase().split('').join(' ')}',
        child: Listener(
          behavior: HitTestBehavior.opaque,
          onPointerDown: _down,
          onPointerMove: _move,
          onPointerUp: _up,
          onPointerCancel: _cancel,
          child: RepaintBoundary(
            child: CustomPaint(
              size: _size,
              painter: _WheelPainter(widget.letters, _from, _trail, _mix),
            ),
          ),
        ),
      );
    },
  );
}

class _WheelPainter extends CustomPainter {
  _WheelPainter(this.letters, this.from, this.trail, this.mix)
    : super(repaint: Listenable.merge([trail, mix]));

  final String letters;
  final List<int> from;
  final _Trail trail;
  final Animation<double> mix;

  @override
  void paint(Canvas canvas, Size size) {
    final (:centers, :radius) = wheelLayout(size, letters.length);
    final mid = size.center(Offset.zero);
    final side = size.shortestSide;
    final plate = hexPath(mid, side * 0.485);
    final line = Paint()
      ..color = ink
      ..style = PaintingStyle.stroke
      ..strokeWidth = side * 0.018;
    canvas
      ..drawPath(plate.shift(Offset(0, side * 0.022)), Paint()..color = ink)
      ..drawPath(plate, Paint()..color = const Color(0xFFF59E0B))
      ..save()
      ..clipPath(plate);
    // Honeycomb pattern on the plate.
    final comb = Paint()
      ..color = const Color(0xFFD97706)
      ..style = PaintingStyle.stroke
      ..strokeWidth = side * 0.012;
    final r = side * 0.075;
    for (var row = -5; row <= 5; row++) {
      for (var col = -5; col <= 5; col++) {
        canvas.drawPath(
          hexPath(
            mid +
                Offset(
                  (col + (row.isOdd ? 0.5 : 0)) * r * sqrt(3),
                  row * r * 1.5,
                ),
            r,
          ),
          comb,
        );
      }
    }
    canvas
      ..restore()
      ..drawPath(plate, line);

    // Shuffle hub.
    canvas
      ..drawCircle(mid, side * 0.092, Paint()..color = honeyDeep)
      ..drawCircle(mid, side * 0.092, line);
    final icon = TextPainter(
      text: TextSpan(
        text: String.fromCharCode(Icons.shuffle_rounded.codePoint),
        style: TextStyle(
          fontFamily: Icons.shuffle_rounded.fontFamily,
          fontSize: side * 0.115,
          color: cream,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    icon.paint(canvas, mid - Offset(icon.width / 2, icon.height / 2));
    icon.dispose();

    if (trail.picked.isNotEmpty) {
      final path = Path();
      for (final (i, p) in trail.picked.indexed) {
        final c = centers[p];
        i == 0 ? path.moveTo(c.dx, c.dy) : path.lineTo(c.dx, c.dy);
      }
      final f = trail.finger;
      if (f != null) path.lineTo(f.dx, f.dy);
      for (final (width, color) in [
        (0.6, ink),
        (0.38, const Color(0xFF38BDF8)),
      ]) {
        canvas.drawPath(
          path,
          Paint()
            ..color = color
            ..style = PaintingStyle.stroke
            ..strokeCap = StrokeCap.round
            ..strokeJoin = StrokeJoin.round
            ..strokeWidth = radius * width,
        );
      }
    }
    final t = Curves.easeInOutBack.transform(mix.value);
    for (var i = 0; i < letters.length; i++) {
      final lit = trail.picked.contains(i);
      paintHexLetter(
        canvas,
        letters[i],
        Offset.lerp(centers[min(from[i], letters.length - 1)], centers[i], t)!,
        radius * (lit ? 1.12 : 1),
        lit: lit,
      );
    }
  }

  @override
  bool shouldRepaint(_WheelPainter old) => old.letters != letters;
}
