import 'dart:math';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/spin_physics.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/art.dart';
import '../widgets/common.dart';
import '../widgets/confetti.dart';
import '../widgets/players_editor.dart';
import '../widgets/spin_controller.dart';

class BottleScreen extends StatefulWidget {
  const BottleScreen({super.key, this.rng});
  final Random? rng;

  @override
  State<BottleScreen> createState() => _BottleScreenState();
}

class _BottleScreenState extends State<BottleScreen>
    with SingleTickerProviderStateMixin {
  late final _spin = SpinController(this);
  late final Random _rng = widget.rng ?? Random();
  late bool _names = Progress.instance.bottleNames;
  late List<String> _players = Progress.instance.playerNames;
  bool _spinning = false;
  bool _landed = false;
  int? _picked;
  int _burst = 0;

  @override
  void initState() {
    super.initState();
    showHelpOnce(this, HelpTopic.bottle);
  }

  @override
  void dispose() {
    _spin.dispose();
    super.dispose();
  }

  void _go([int? turns, int direction = 1]) {
    if (_spinning) return;
    Fx.play(Sfx.whoosh);
    setState(() {
      _spinning = true;
      _landed = false;
      _picked = null;
    });
    _spin.spinTo(
      _names ? fairSeatTarget(_players.length, _rng) : _rng.nextDouble() * tau,
      turns: turns ?? 3 + _rng.nextInt(3),
      direction: direction,
      onStop: () {
        Fx.play(Sfx.bonus);
        Fx.heavy();
        setState(() {
          _spinning = false;
          _landed = true;
          _burst++;
          if (_names) _picked = seatPointedAt(_spin.rotation, _players.length);
        });
      },
    );
  }

  void _setNames(bool v) {
    Progress.instance.bottleNames = v;
    setState(() {
      _names = v;
      _landed = false;
      _picked = null;
    });
  }

  Future<void> _editNames() async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => const PlayersScreen()));
    if (!mounted) return;
    setState(() {
      _players = Progress.instance.playerNames;
      _picked = null;
      _landed = false;
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: CarnivalBackground(
      child: SafeArea(
        child: Stack(
          children: [
            Column(
              children: [
                const ScreenHeader(
                  title: 'Spin the Bottle',
                  actions: [HelpButton(HelpTopic.bottle)],
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 6, 18, 8),
                  child: Row(
                    children: [
                      Expanded(
                        child: ChoiceRow<bool>(
                          options: const {false: 'Free', true: 'Names'},
                          value: _names,
                          onChanged: _spinning ? null : _setNames,
                        ),
                      ),
                      if (_names) ...[
                        const SizedBox(width: 10),
                        ChunkyIconButton(
                          icon: Icons.group_add_rounded,
                          size: 46,
                          color: GameColors.mint,
                          tooltip: 'Edit names',
                          onPressed: _spinning ? null : _editNames,
                        ),
                      ],
                    ],
                  ),
                ),
                SizedBox(
                  height: 46,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 18),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: OutlinedText(
                        _spinning
                            ? 'Spinning...'
                            : _picked != null
                            ? '${_players[_picked!]}!'
                            : _landed
                            ? 'The cork points at you!'
                            : _names
                            ? 'Who will it be?'
                            : 'Sit in a circle and spin',
                        size: 28,
                        color: _landed ? AppColors.sunshine : Colors.white,
                      ),
                    ),
                  ),
                ),
                Expanded(child: _table()),
                Padding(
                  padding: const EdgeInsets.fromLTRB(28, 8, 28, 12),
                  child: ChunkyButton(
                    label: 'SPIN',
                    icon: Icons.refresh_rounded,
                    fontSize: 28,
                    onPressed: _spinning ? null : _go,
                  ),
                ),
                const MavBannerAd(),
              ],
            ),
            Positioned.fill(child: ConfettiLayer(burst: _burst)),
          ],
        ),
      ),
    ),
  );

  Widget _table() => LayoutBuilder(
    builder: (context, box) {
      final size = box.biggest;
      final c = size.center(Offset.zero);
      final chipW = min(92.0, size.width * 0.24);
      const chipH = 32.0;
      // Names sit on a rounded rectangle, but always exactly in the direction
      // of their seat, so the bottle and the name agree.
      final rx = size.width / 2 - chipW / 2 - 8;
      final ry = size.height / 2 - chipH / 2 - 8;
      Offset seat(int i) {
        final d = Offset.fromDirection(-pi / 2 + tau * i / _players.length);
        final k = pow(d.dx.abs() / rx, 4) + pow(d.dy.abs() / ry, 4);
        return c + d * pow(k, -0.25).toDouble();
      }

      final r =
          min(size.width, size.height) / 2 - (_names ? chipW / 2 + 8 : 14);
      return GestureDetector(
        behavior: HitTestBehavior.opaque,
        onPanEnd: (d) {
          final v = d.velocity.pixelsPerSecond;
          if (v.distance < 250) return;
          final o = d.localPosition - c;
          final clockwise = o.dx * v.dy - o.dy * v.dx >= 0;
          _go((v.distance / 500).round().clamp(3, 7), clockwise ? 1 : -1);
        },
        child: Stack(
          children: [
            Positioned.fill(
              child: RepaintBoundary(
                child: CustomPaint(
                  painter: _BottlePainter(
                    _spin,
                    max(40, r),
                    landed: _landed && !_names,
                  ),
                ),
              ),
            ),
            if (_names)
              for (final (i, n) in _players.indexed)
                Positioned(
                  left: seat(i).dx - chipW / 2,
                  top: seat(i).dy - chipH / 2,
                  width: chipW,
                  height: chipH,
                  child: _Seat(
                    name: n,
                    color: AppColors.people[i],
                    picked: _picked == i,
                  ),
                ),
          ],
        ),
      );
    },
  );
}

class _Seat extends StatelessWidget {
  const _Seat({required this.name, required this.color, required this.picked});
  final String name;
  final Color color;
  final bool picked;

  @override
  Widget build(BuildContext context) => AnimatedScale(
    scale: picked ? 1.12 : 1,
    duration: const Duration(milliseconds: 250),
    curve: Curves.easeOutBack,
    child: Container(
      alignment: Alignment.center,
      padding: const EdgeInsets.symmetric(horizontal: 8),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(17),
        border: Border.all(
          color: picked ? Colors.white : AppColors.ink,
          width: 3,
        ),
        boxShadow: const [
          BoxShadow(color: AppColors.ink, offset: Offset(0, 4)),
        ],
      ),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          name,
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w700,
            color: AppColors.ink,
          ),
        ),
      ),
    ),
  );
}

class _BottlePainter extends CustomPainter {
  _BottlePainter(this.spin, this.r, {required this.landed})
    : super(repaint: spin);

  final SpinController spin;
  final double r;
  final bool landed;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    paintIsland(canvas, c, r);
    canvas.save();
    canvas.translate(c.dx, c.dy);
    canvas.rotate(spin.rotation);
    if (landed) {
      // Arrow from the cork to the winner.
      final tip = Path()
        ..moveTo(0, -r * 0.93)
        ..lineTo(r * 0.11, -r * 0.77)
        ..lineTo(-r * 0.11, -r * 0.77)
        ..close();
      canvas.drawPath(
        tip,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeJoin = StrokeJoin.round
          ..strokeWidth = max(4, r * 0.05)
          ..color = AppColors.ink,
      );
      canvas.drawPath(tip, Paint()..color = const Color(0xFFFF4D6D));
    }
    paintBottle(canvas, r * 1.5);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_BottlePainter old) => old.r != r || old.landed != landed;
}

/// Edits the shared player list outside a party.
class PlayersScreen extends StatefulWidget {
  const PlayersScreen({super.key});

  @override
  State<PlayersScreen> createState() => _PlayersScreenState();
}

class _PlayersScreenState extends State<PlayersScreen> {
  final _editor = GlobalKey<PlayersEditorState>();

  @override
  Widget build(BuildContext context) => Scaffold(
    body: CarnivalBackground(
      child: SafeArea(
        child: Column(
          children: [
            const ScreenHeader(title: 'Players'),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(18),
                child: GamePanel(
                  padding: const EdgeInsets.all(14),
                  child: PlayersEditor(key: _editor),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(28, 4, 28, 14),
              child: ChunkyButton(
                label: 'Save',
                icon: Icons.check_rounded,
                color: GameColors.lime,
                onPressed: () {
                  Progress.instance.playerNames = _editor.currentState!.names;
                  Navigator.of(context).pop();
                },
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
