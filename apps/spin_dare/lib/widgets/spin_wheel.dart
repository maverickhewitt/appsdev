import 'dart:math';
import 'dart:ui' as ui;

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/spin_physics.dart';
import '../game/wheel.dart';
import '../services/feedback.dart';
import '../theme.dart';
import 'spin_controller.dart';

class SliceLook {
  const SliceLook(this.label, this.color);
  final String label;
  final Color color;

  @override
  bool operator ==(Object other) =>
      other is SliceLook && other.label == label && other.color == color;
  @override
  int get hashCode => Object.hash(label, color);
}

/// Carnival wheel. Tap the middle or flick the rim to spin it.
class SpinWheel extends StatefulWidget {
  const SpinWheel({
    super.key,
    required this.controller,
    required this.slices,
    this.rim = AppColors.amber,
    this.onSpin,
  });

  final SpinController controller;
  final List<SliceLook> slices;
  final Color rim;

  /// Asks the owner to start a spin; [turns] grows with the flick.
  final void Function(int turns, int direction)? onSpin;

  /// Starts a fair spin and reports the slice under the pointer at rest.
  static void spin(
    SpinController c,
    int count, {
    required Random rng,
    required int turns,
    required int direction,
    required ValueChanged<int> onResult,
  }) => c.spinTo(
    fairWheelTarget(count, rng),
    turns: turns,
    direction: direction,
    pegs: pegCount(count),
    onStop: () => onResult(sliceUnderPointer(c.rotation, count)),
  );

  @override
  State<SpinWheel> createState() => _SpinWheelState();
}

class _SpinWheelState extends State<SpinWheel> {
  _DiscArt? _disc;
  final _sinceClick = Stopwatch()..start();

  int get _pegs => pegCount(widget.slices.length);

  @override
  void initState() {
    super.initState();
    widget.controller.onPeg = _click;
  }

  @override
  void didUpdateWidget(SpinWheel old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller.onPeg = null;
      widget.controller.onPeg = _click;
    }
  }

  void _click() {
    // Faster than this the clicks turn into noise and the sound engine chokes.
    if (_sinceClick.elapsedMilliseconds < 45) return;
    _sinceClick.reset();
    Fx.play(Sfx.tick, volume: 0.6);
    Fx.light();
  }

  @override
  void dispose() {
    widget.controller.onPeg = null;
    _disc?.picture.dispose();
    super.dispose();
  }

  _DiscArt _art(double size) {
    final old = _disc;
    if (old != null && old.matches(size, widget.slices, widget.rim)) return old;
    old?.picture.dispose();
    return _disc = _DiscArt(size, widget.slices, widget.rim);
  }

  static double _cross(Offset a, Offset b) => a.dx * b.dy - a.dy * b.dx;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final size = min(box.maxWidth, box.maxHeight);
      if (size <= 0) return const SizedBox();
      final center = Offset(size / 2, size / 2);
      final c = widget.controller;
      final canSpin = widget.onSpin != null;
      return Center(
        child: SizedBox.square(
          dimension: size,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapUp: !canSpin
                ? null
                : (d) {
                    if (c.isSpinning) return;
                    if ((d.localPosition - center).distance < size * 0.16) {
                      widget.onSpin!(4 + Random().nextInt(3), 1);
                    }
                  },
            onPanUpdate: !canSpin
                ? null
                : (d) {
                    final r = d.localPosition - center;
                    if (r.distance < 12) return;
                    c.dragBy(
                      (_cross(r, d.delta) / r.distanceSquared).clamp(-0.6, 0.6),
                      pegs: _pegs,
                    );
                  },
            onPanEnd: !canSpin
                ? null
                : (d) {
                    if (c.isSpinning) return;
                    final r = d.localPosition - center;
                    if (r.distance < 12) return;
                    final speed =
                        _cross(r, d.velocity.pixelsPerSecond) /
                        r.distanceSquared;
                    if (speed.abs() < 2.5) return; // Placed, not flicked.
                    widget.onSpin!(
                      (3 + speed.abs() / 6).round().clamp(3, 8),
                      speed < 0 ? -1 : 1,
                    );
                  },
            child: RepaintBoundary(
              child: CustomPaint(
                painter: _WheelPainter(c, _art(size), _pegs, widget.rim),
              ),
            ),
          ),
        ),
      );
    },
  );
}

const _ink = AppColors.ink;

/// The turning part, recorded once so a frame is just one rotated picture.
class _DiscArt {
  _DiscArt(this.size, this.slices, this.rim) {
    final rec = ui.PictureRecorder();
    paintDisc(Canvas(rec), size, slices, rim);
    picture = rec.endRecording();
  }

  final double size;
  final List<SliceLook> slices;
  final Color rim;
  late final ui.Picture picture;

  bool matches(double s, List<SliceLook> l, Color r) {
    if (s != size || r != rim || l.length != slices.length) return false;
    for (var i = 0; i < l.length; i++) {
      if (l[i] != slices[i]) return false;
    }
    return true;
  }
}

/// Radius of the whole wheel inside a [size] square (pointer sits on top).
double wheelRadius(double size) => size * 0.465;

/// Slices, labels, rim and pegs around (0, 0), unrotated.
void paintDisc(Canvas canvas, double size, List<SliceLook> slices, Color rim) {
  final r = wheelRadius(size);
  final line = max(2.0, size * 0.011);
  final face = r * 0.87;
  final n = slices.length;
  final w = tau / n;
  final stroke = Paint()
    ..style = PaintingStyle.stroke
    ..strokeWidth = line
    ..color = _ink;

  canvas.drawCircle(Offset.zero, r, Paint()..color = rim);
  canvas.drawCircle(
    Offset.zero,
    r * 0.965,
    Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = r * 0.03
      ..color = Colors.white.withValues(alpha: 0.45),
  );
  canvas.drawCircle(Offset.zero, r, stroke..strokeWidth = line * 1.5);
  stroke.strokeWidth = line;

  final rect = Rect.fromCircle(center: Offset.zero, radius: face);
  for (var i = 0; i < n; i++) {
    canvas.drawArc(
      rect,
      -pi / 2 + i * w,
      w,
      true,
      Paint()..color = slices[i].color,
    );
  }
  for (var i = 0; i < n; i++) {
    canvas.drawLine(
      Offset.zero,
      Offset.fromDirection(-pi / 2 + i * w, face),
      stroke,
    );
  }
  // Soft shade toward the rim gives the disc some depth.
  canvas.drawCircle(
    Offset.zero,
    face,
    Paint()
      ..shader = ui.Gradient.radial(
        Offset.zero,
        face,
        [Colors.transparent, _ink.withValues(alpha: 0.22)],
        [0.72, 1],
      ),
  );
  canvas.drawCircle(Offset.zero, face, stroke);

  for (var i = 0; i < n; i++) {
    canvas.save();
    canvas.rotate(-pi / 2 + (i + 0.5) * w);
    _paintLabel(canvas, slices[i], inner: r * 0.27, outer: face * 0.95, w: w);
    canvas.restore();
  }

  final pegs = pegCount(n);
  final pegR = max(2.2, r * 0.026);
  for (var i = 0; i < pegs; i++) {
    final at = Offset.fromDirection(-pi / 2 + i * tau / pegs, r * 0.935);
    canvas.drawCircle(at, pegR + line * 0.7, Paint()..color = _ink);
    canvas.drawCircle(at, pegR, Paint()..color = AppColors.cream);
  }
}

/// Fits a label along the slice: smaller and on two lines when it is long.
void _paintLabel(
  Canvas canvas,
  SliceLook slice, {
  required double inner,
  required double outer,
  required double w,
}) {
  final width = outer - inner;
  // Text height that fits between the borders [at] this distance from center.
  double room(double at) => w >= pi ? outer : 2 * at * tan(w / 2) * 0.9;
  TextPainter? best;
  var fontSize = min(outer * 0.21, 42.0);
  while (true) {
    final last = fontSize <= 7;
    final tp = TextPainter(
      text: TextSpan(
        text: slice.label,
        style: TextStyle(
          fontFamily: gameFont,
          fontWeight: FontWeight.w700,
          fontSize: fontSize,
          height: 1.02,
          color: AppColors.inkOn(slice.color),
        ),
      ),
      textAlign: TextAlign.right,
      textWidthBasis: TextWidthBasis.longestLine,
      textDirection: TextDirection.ltr,
      maxLines: 2,
      ellipsis: '…',
    )..layout(maxWidth: width);
    // The text hugs the rim, so its inner end has the least room.
    final start = outer - tp.width;
    final words = slice.label.split(' ');
    final broken = words.any((s) => _wordWidth(s, tp.text!.style!) > width);
    final fits =
        !tp.didExceedMaxLines &&
        !broken &&
        tp.height <= room(max(start, inner));
    if (fits || last) {
      best?.dispose();
      best = tp;
      break;
    }
    tp.dispose();
    fontSize = max(7, fontSize - 1);
  }
  best.paint(canvas, Offset(outer - best.width, -best.height / 2));
  best.dispose();
}

double _wordWidth(String word, TextStyle style) {
  final tp = TextPainter(
    text: TextSpan(text: word, style: style),
    textDirection: TextDirection.ltr,
  )..layout();
  final w = tp.width;
  tp.dispose();
  return w;
}

class _WheelPainter extends CustomPainter {
  _WheelPainter(this.c, this.disc, this.pegs, this.rim) : super(repaint: c);

  final SpinController c;
  final _DiscArt disc;
  final int pegs;
  final Color rim;

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width;
    final center = Offset(s / 2, s * 0.515);
    paintWheelBase(canvas, center, s, rim);
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(c.rotation);
    canvas.drawPicture(disc.picture);
    canvas.restore();
    paintWheelTop(
      canvas,
      center,
      s,
      flap: pointerFlap(c.rotation, c.direction, pegs),
    );
  }

  @override
  bool shouldRepaint(_WheelPainter old) =>
      old.disc != disc || old.pegs != pegs || old.c != c;
}

/// How far the pointer is pushed aside (-1..1) by the peg next to it. A peg
/// lifts it on approach and lets it snap back once it has passed the middle.
double pointerFlap(double rotation, int direction, int pegs) {
  final gap = tau / pegs;
  final phase = wrap(rotation) % gap / gap;
  final near = direction >= 0 ? phase : 1 - phase;
  const from = 0.62;
  return near < from ? 0 : (near - from) / (1 - from) * direction;
}

void paintWheelBase(Canvas canvas, Offset center, double s, Color rim) {
  final r = wheelRadius(s);
  canvas.drawCircle(
    center + Offset(0, s * 0.022),
    r + s * 0.008,
    Paint()..color = _ink,
  );
}

/// Parts that do not turn: gloss, hub and pointer.
void paintWheelTop(Canvas canvas, Offset center, double s, {double flap = 0}) {
  final r = wheelRadius(s);
  final line = max(2.0, s * 0.011);
  final ink = Paint()
    ..style = PaintingStyle.stroke
    ..strokeWidth = line
    ..strokeJoin = StrokeJoin.round
    ..color = _ink;

  canvas.drawArc(
    Rect.fromCircle(center: center, radius: r * 0.8),
    -pi * 0.92,
    pi * 0.3,
    false,
    Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = r * 0.06
      ..color = Colors.white.withValues(alpha: 0.15),
  );

  final hub = r * 0.2;
  canvas.drawCircle(
    center + Offset(0, hub * 0.16),
    hub + line,
    Paint()..color = _ink,
  );
  canvas.drawCircle(center, hub, Paint()..color = AppColors.sunshine);
  canvas.drawCircle(center, hub, ink);
  canvas.drawPath(starPath(center, hub * 0.62), Paint()..color = _ink);
  canvas.drawPath(
    starPath(center - Offset(0, hub * 0.05), hub * 0.46),
    Paint()..color = Colors.white,
  );

  // Pointer hinged above the rim.
  canvas.save();
  canvas.translate(center.dx, center.dy - r - s * 0.008);
  canvas.rotate(-flap * 0.42);
  final len = s * 0.105, half = s * 0.045;
  final p = Path()
    ..moveTo(-half, -s * 0.02)
    ..quadraticBezierTo(-half, -s * 0.06, 0, -s * 0.06)
    ..quadraticBezierTo(half, -s * 0.06, half, -s * 0.02)
    ..lineTo(0, len - s * 0.02)
    ..close();
  canvas.drawPath(p.shift(Offset(0, s * 0.012)), Paint()..color = _ink);
  canvas.drawPath(p, Paint()..color = const Color(0xFFFF4D6D));
  canvas.drawPath(p, ink);
  canvas.drawCircle(
    Offset(0, -s * 0.022),
    s * 0.014,
    Paint()..color = AppColors.cream,
  );
  canvas.restore();
}

Path starPath(Offset c, double r, {double inner = 0.5}) {
  final p = Path();
  for (var i = 0; i < 10; i++) {
    final o =
        c +
        Offset.fromDirection(-pi / 2 + i * pi / 5, i.isEven ? r : r * inner);
    i == 0 ? p.moveTo(o.dx, o.dy) : p.lineTo(o.dx, o.dy);
  }
  return p..close();
}

/// Slices of [wheel] in theme colors, with single-slice overrides.
List<SliceLook> looksFor(
  List<WheelSlice> slices,
  int Function(int i, int count) themeColor,
) => [
  for (var i = 0; i < slices.length; i++)
    SliceLook(
      slices[i].label,
      Color(
        slices[i].color == null
            ? themeColor(i, slices.length)
            : sliceColors[slices[i].color!],
      ),
    ),
];
