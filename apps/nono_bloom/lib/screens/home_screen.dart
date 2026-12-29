import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/daily.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/art.dart';
import '../widgets/help.dart';
import 'gallery_screen.dart';
import 'game_screen.dart';
import 'settings_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  Progress get _p => Progress.instance;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _p.dropOldDailySaves(Progress.clock());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Back after a night: there is a new Daily Picture.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) setState(() {});
  }

  Future<void> _open(Widget screen) async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => screen));
    if (mounted) setState(() {});
  }

  void _play() {
    final next = _p.nextPicture();
    _open(
      next == null
          ? const GalleryScreen()
          : GameScreen(puzzle: Puzzle.gallery(next)),
    );
  }

  void _daily() {
    final today = Progress.clock();
    _open(
      _p.dayStars(today) > 0
          ? const GalleryScreen(page: 3)
          : GameScreen(puzzle: Puzzle.daily(today)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final today = Progress.clock();
    final next = _p.nextPicture();
    final resume = next != null && _p.hasSave(Puzzle.gallery(next));
    final dailyDone = _p.dayStars(today) > 0;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              _topBar(today),
              const Expanded(
                flex: 5,
                child: Padding(
                  padding: EdgeInsets.fromLTRB(20, 14, 20, 10),
                  child: Center(child: LogoBloom()),
                ),
              ),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 20),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: OutlinedText(
                    'NONO BLOOM',
                    size: 50,
                    color: Bloom.terracotta,
                  ),
                ),
              ),
              const Padding(
                padding: EdgeInsets.fromLTRB(20, 2, 20, 10),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    'Solve the numbers, grow the picture',
                    style: TextStyle(
                      color: Bloom.ink,
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: Column(
                  children: [
                    ChunkyButton(
                      label: next == null
                          ? 'GALLERY'
                          : resume
                          ? 'CONTINUE'
                          : 'PLAY',
                      icon: Icons.play_arrow_rounded,
                      height: 62,
                      fontSize: 28,
                      onPressed: _play,
                    ),
                    const SizedBox(height: 8),
                    ChunkyButton(
                      label: 'DAILY ${dailySize(today)}×${dailySize(today)}',
                      icon: Icons.calendar_month_rounded,
                      height: 50,
                      fontSize: 20,
                      color: GameColors.sun,
                      trailing: Icon(
                        dailyDone
                            ? Icons.check_circle_rounded
                            : Icons.arrow_forward_rounded,
                        color: dailyDone ? const Color(0xFF11803A) : Bloom.ink,
                        size: 24,
                      ),
                      onPressed: _daily,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Row(
                  children: [
                    for (var i = 0; i < packs.length; i++)
                      Expanded(child: _packTile(i)),
                  ],
                ),
              ),
              const Spacer(),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _topBar(DateTime today) {
    final streak = _p.streak(today);
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
      child: Row(
        children: [
          Expanded(
            child: Align(
              alignment: Alignment.centerLeft,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: HudChip(
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.local_fire_department_rounded,
                        color: GameColors.sun,
                        size: 24,
                      ),
                      const SizedBox(width: 4),
                      Text(streak == 1 ? '1 day' : '$streak days'),
                    ],
                  ),
                ),
              ),
            ),
          ),
          ChunkyIconButton(
            icon: Icons.question_mark_rounded,
            tooltip: 'How to play',
            size: 44,
            color: GameColors.sky,
            onPressed: () => showHelp(context),
          ),
          const SizedBox(width: 8),
          ChunkyIconButton(
            icon: Icons.settings_rounded,
            tooltip: 'Settings',
            size: 44,
            onPressed: () => _open(const SettingsScreen()),
          ),
        ],
      ),
    );
  }

  Widget _packTile(int index) {
    final pack = packs[index];
    final open = _p.isPackOpen(pack);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 5),
      child: Semantics(
        button: true,
        label: '${pack.label} gallery',
        child: GestureDetector(
          onTap: () => _open(GalleryScreen(page: index)),
          child: GamePanel(
            color: open ? null : const Color(0xFF6F8F72),
            padding: const EdgeInsets.fromLTRB(4, 8, 4, 8),
            radius: 20,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Column(
                children: [
                  OutlinedText(pack.label, size: 24, color: GameColors.lime),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Icon(
                        open ? Icons.photo_library_rounded : Icons.lock_rounded,
                        size: 17,
                        color: Colors.white,
                      ),
                      const SizedBox(width: 5),
                      Text(
                        '${_p.solvedIn(pack)}/${pack.pictures.length}',
                        style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
