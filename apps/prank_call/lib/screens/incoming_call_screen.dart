import 'dart:async';
import 'dart:ui';

import 'package:material_ui/material_ui.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../characters/character.dart';
import '../characters/face.dart';
import '../services/progress.dart';
import '../services/ringer.dart';
import '../theme.dart';
import 'in_call_screen.dart';

/// Realistic phone-style incoming call. Pops with `true` if answered.
class IncomingCallScreen extends StatefulWidget {
  const IncomingCallScreen({
    super.key,
    required this.character,
    required this.video,
  });

  final Character character;
  final bool video;

  @override
  State<IncomingCallScreen> createState() => _IncomingCallScreenState();
}

class _IncomingCallScreenState extends State<IncomingCallScreen>
    with SingleTickerProviderStateMixin {
  final _ringer = Ringer();
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  )..repeat();
  Timer? _timeout;

  @override
  void initState() {
    super.initState();
    WakelockPlus.enable();
    _ringer.start(vibrate: Progress.instance.vibration);
    // Like a real phone: stop ringing after 30 seconds.
    _timeout = Timer(const Duration(seconds: 30), () => _end(false));
  }

  @override
  void dispose() {
    _timeout?.cancel();
    _pulse.dispose();
    _ringer.dispose();
    WakelockPlus.disable();
    super.dispose();
  }

  void _end(bool answered) {
    _timeout?.cancel();
    _ringer.stop();
    if (!mounted) return;
    if (answered) {
      Navigator.of(context).pushReplacement(
        PageRouteBuilder<void>(
          pageBuilder: (_, _, _) =>
              InCallScreen(character: widget.character, video: widget.video),
          transitionDuration: const Duration(milliseconds: 250),
          transitionsBuilder: (_, a, _, child) =>
              FadeTransition(opacity: a, child: child),
        ),
        result: true,
      );
    } else {
      Navigator.of(context).pop(false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.character;
    const sys = TextStyle(fontFamily: 'Roboto', color: Colors.white);
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        fit: StackFit.expand,
        children: [
          ImageFiltered(
            imageFilter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
            child: CharacterFace(look: c.look),
          ),
          const ColoredBox(color: Color(0x88000000)),
          SafeArea(
            child: Column(
              children: [
                const SizedBox(height: 48),
                Text(
                  widget.video ? 'Incoming video call' : 'Incoming call',
                  style: sys.copyWith(fontSize: 17, color: Colors.white70),
                ),
                const SizedBox(height: 10),
                Text(
                  c.name,
                  style: sys.copyWith(
                    fontSize: 38,
                    fontWeight: FontWeight.w400,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Mobile',
                  style: sys.copyWith(fontSize: 16, color: Colors.white60),
                ),
                const Spacer(),
                AnimatedBuilder(
                  animation: _pulse,
                  builder: (_, child) => CustomPaint(
                    painter: _PulsePainter(_pulse.value),
                    child: child,
                  ),
                  child: Container(
                    width: 170,
                    height: 170,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white24, width: 3),
                    ),
                    child: ClipOval(child: CharacterFace(look: c.look)),
                  ),
                ),
                const Spacer(flex: 2),
                Padding(
                  padding: const EdgeInsets.fromLTRB(48, 0, 48, 56),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _RoundAction(
                        color: callRed,
                        icon: Icons.call_end_rounded,
                        label: 'Decline',
                        onTap: () => _end(false),
                      ),
                      AnimatedBuilder(
                        animation: _pulse,
                        builder: (_, child) => Transform.translate(
                          offset: Offset(
                            0,
                            -6 * (1 - (2 * _pulse.value - 1).abs()),
                          ),
                          child: child,
                        ),
                        child: _RoundAction(
                          color: callGreen,
                          icon: widget.video
                              ? Icons.videocam_rounded
                              : Icons.call_rounded,
                          label: 'Accept',
                          onTap: () => _end(true),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _RoundAction extends StatelessWidget {
  const _RoundAction({
    required this.color,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final Color color;
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Material(
          color: color,
          shape: const CircleBorder(),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onTap,
            child: SizedBox(
              width: 74,
              height: 74,
              child: Icon(icon, color: Colors.white, size: 36),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Text(
          label,
          style: const TextStyle(
            fontFamily: 'Roboto',
            fontSize: 15,
            color: Colors.white,
          ),
        ),
      ],
    );
  }
}

class _PulsePainter extends CustomPainter {
  _PulsePainter(this.t);
  final double t;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    for (var i = 0; i < 2; i++) {
      final p = (t + i * 0.5) % 1.0;
      canvas.drawCircle(
        c,
        size.width / 2 + p * 60,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = Colors.white.withValues(alpha: (1 - p) * 0.4),
      );
    }
  }

  @override
  bool shouldRepaint(covariant _PulsePainter old) => old.t != t;
}
