import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../characters/character.dart';
import '../characters/face.dart';
import '../services/call_audio.dart';
import '../services/conversation.dart';
import '../services/ear.dart';
import '../services/progress.dart';
import '../services/voice.dart';
import '../theme.dart';

const _sys = TextStyle(fontFamily: 'Roboto', color: Colors.white);

/// The call itself: the character talks, listens and answers, then hangs up.
class InCallScreen extends StatefulWidget {
  const InCallScreen({super.key, required this.character, required this.video});
  final Character character;
  final bool video;

  @override
  State<InCallScreen> createState() => _InCallScreenState();
}

class _InCallScreenState extends State<InCallScreen>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  final _voice = Voice();
  final _audio = CallAudio();
  final _ear = Ear();
  bool _micAllowed = false;
  late final AnimationController _scare = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 180),
    reverseDuration: const Duration(milliseconds: 600),
  );
  Timer? _clock;
  int _seconds = 0;
  bool _connected = false;
  bool _ended = false;
  bool _muted = false;
  bool _speaker = true;

  CameraController? _camera;
  List<CameraDescription> _cameras = const [];
  int _cameraIndex = 0;

  Character get c => widget.character;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (widget.video) _startCamera();
    _run();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _ended = true;
    _clock?.cancel();
    _voice.dispose();
    _audio.dispose();
    _ear.dispose();
    _scare.dispose();
    _camera?.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Never keep the microphone or the voice on behind the owner's back.
    if (state == AppLifecycleState.paused) _hangUp();
  }

  // ----------------------------------------------------------------- camera

  Future<void> _startCamera() async {
    try {
      _cameras = await availableCameras();
      if (_cameras.isEmpty) return;
      final front = _cameras.indexWhere(
        (d) => d.lensDirection == CameraLensDirection.front,
      );
      _cameraIndex = front < 0 ? 0 : front;
      await _openCamera();
    } catch (e) {
      debugPrint('Camera unavailable: $e');
    }
  }

  Future<void> _openCamera() async {
    final old = _camera;
    _camera = null;
    if (mounted) setState(() {});
    await old?.dispose();
    final ctrl = CameraController(
      _cameras[_cameraIndex],
      ResolutionPreset.low,
      enableAudio: false,
    );
    try {
      await ctrl.initialize();
      if (!mounted || _ended) {
        await ctrl.dispose();
        return;
      }
      setState(() => _camera = ctrl);
    } catch (e) {
      debugPrint('Camera init failed: $e');
      await ctrl.dispose();
    }
  }

  void _flipCamera() {
    if (_cameras.length < 2) return;
    _cameraIndex = (_cameraIndex + 1) % _cameras.length;
    _openCamera();
  }

  // ----------------------------------------------------------------- script

  Future<void> _run() async {
    unawaited(_voice.init());
    await Future<void>.delayed(const Duration(milliseconds: 1300));
    if (_ended) return;
    setState(() => _connected = true);
    // Sound never holds up the call, whatever the phone does with it.
    unawaited(_audio.start(c.id, music: Progress.instance.music));
    if (Progress.instance.talkBack) _micAllowed = await _ear.start();
    if (_ended) return;
    if (_micAllowed && _muted) await _ear.stop();
    _clock = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _seconds++);
    });
    await Future<void>.delayed(const Duration(milliseconds: 500));
    await Conversation(
      c,
      say: (clip, text) => _voice.say(clip, text, pitch: c.pitch, rate: c.rate),
      listen: _listen,
      canHear: () => _micAllowed,
      stopped: () => _ended,
      onScare: _jumpScare,
    ).run();
    if (_ended) return;
    await Future<void>.delayed(const Duration(milliseconds: 600));
    _hangUp();
  }

  Future<bool> _listen(Duration patience) async {
    unawaited(_audio.setListening(true));
    final heard = await _ear.listen(patience);
    if (!_ended) unawaited(_audio.setListening(false));
    return heard;
  }

  void _toggleMute() {
    setState(() => _muted = !_muted);
    if (!_micAllowed || _ended) return;
    unawaited(_muted ? _ear.stop() : _ear.start());
  }

  /// [off] is the volume with the speaker button off.
  void _toggleSpeaker(double off) {
    setState(() => _speaker = !_speaker);
    final volume = _speaker ? 1.0 : off;
    unawaited(_voice.setVolume(volume));
    unawaited(_audio.setSpeaker(volume));
  }

  Future<void> _jumpScare() async {
    if (Progress.instance.vibration) {
      HapticFeedback.heavyImpact();
      Future.delayed(
        const Duration(milliseconds: 120),
        HapticFeedback.heavyImpact,
      );
      Future.delayed(const Duration(milliseconds: 240), HapticFeedback.vibrate);
    }
    _audio.scare();
    await _scare.forward(from: 0);
    await Future<void>.delayed(const Duration(milliseconds: 900));
    if (mounted) await _scare.reverse();
  }

  Future<void> _hangUp() async {
    if (_ended) return;
    _ended = true;
    _clock?.cancel();
    if (mounted) setState(() {});
    unawaited(_ear.stop());
    unawaited(_voice.stop());
    unawaited(_audio.hangUp());
    await Future<void>.delayed(const Duration(milliseconds: 1100));
    if (mounted) Navigator.of(context).pop(true);
  }

  String get _time {
    if (_ended) return 'Call ended';
    if (!_connected) return 'Connecting…';
    final m = _seconds ~/ 60, s = _seconds % 60;
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  // ------------------------------------------------------------------ build

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _hangUp();
      },
      child: Scaffold(
        backgroundColor: Colors.black,
        body: widget.video ? _videoCall() : _voiceCall(),
      ),
    );
  }

  Widget _face({bool background = true}) => AnimatedBuilder(
    animation: _scare,
    builder: (_, _) => ValueListenableBuilder<bool>(
      valueListenable: _voice.speaking,
      builder: (_, speaking, _) => CharacterFace(
        look: c.look,
        speaking: speaking,
        scare: _scare.value,
        background: background,
      ),
    ),
  );

  Widget _videoCall() {
    return Stack(
      fit: StackFit.expand,
      children: [
        AnimatedOpacity(
          opacity: _connected ? 1 : 0.35,
          duration: const Duration(milliseconds: 400),
          child: _face(),
        ),
        // top shade + name
        const Positioned(
          left: 0,
          right: 0,
          top: 0,
          height: 160,
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0xAA000000), Color(0x00000000)],
              ),
            ),
          ),
        ),
        SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  c.name,
                  style: _sys.copyWith(
                    fontSize: 24,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  _time,
                  style: _sys.copyWith(fontSize: 15, color: Colors.white70),
                ),
              ],
            ),
          ),
        ),
        // self view
        SafeArea(
          child: Align(
            alignment: Alignment.topRight,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(0, 16, 16, 0),
              child: Container(
                width: 104,
                height: 150,
                decoration: BoxDecoration(
                  color: const Color(0xFF222222),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: Colors.white54, width: 1.5),
                ),
                clipBehavior: Clip.antiAlias,
                child: _selfView(),
              ),
            ),
          ),
        ),
        Align(
          alignment: Alignment.bottomCenter,
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 28),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                children: [
                  _CallButton(
                    icon: _muted ? Icons.mic_off_rounded : Icons.mic_rounded,
                    active: _muted,
                    onTap: _toggleMute,
                  ),
                  _CallButton(
                    icon: Icons.flip_camera_ios_rounded,
                    onTap: _flipCamera,
                  ),
                  _CallButton(
                    icon: Icons.call_end_rounded,
                    color: callRed,
                    size: 70,
                    onTap: _hangUp,
                  ),
                  _CallButton(
                    icon: _speaker
                        ? Icons.volume_up_rounded
                        : Icons.volume_off_rounded,
                    active: !_speaker,
                    onTap: () => _toggleSpeaker(0),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _selfView() {
    final cam = _camera;
    if (cam == null || !cam.value.isInitialized) {
      return const Center(
        child: Icon(Icons.person_rounded, color: Colors.white38, size: 56),
      );
    }
    final front =
        _cameras[_cameraIndex].lensDirection == CameraLensDirection.front;
    return FittedBox(
      fit: BoxFit.cover,
      child: SizedBox(
        width: 100,
        height: 100 * cam.value.aspectRatio,
        child: Transform(
          alignment: Alignment.center,
          transform: Matrix4.diagonal3Values(front ? -1 : 1, 1, 1),
          child: CameraPreview(cam),
        ),
      ),
    );
  }

  Widget _voiceCall() {
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [c.look.bgTop, Colors.black],
        ),
      ),
      child: SafeArea(
        child: Column(
          children: [
            const SizedBox(height: 56),
            Text(c.name, style: _sys.copyWith(fontSize: 34)),
            const SizedBox(height: 8),
            Text(
              _time,
              style: _sys.copyWith(fontSize: 17, color: Colors.white70),
            ),
            const SizedBox(height: 36),
            Container(
              width: 160,
              height: 160,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: Colors.white24, width: 3),
              ),
              child: ClipOval(child: _face()),
            ),
            const Spacer(),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 36),
              child: GridView.count(
                crossAxisCount: 3,
                shrinkWrap: true,
                mainAxisSpacing: 22,
                physics: const NeverScrollableScrollPhysics(),
                children: [
                  _CallButton(
                    icon: _muted ? Icons.mic_off_rounded : Icons.mic_rounded,
                    label: 'Mute',
                    active: _muted,
                    onTap: _toggleMute,
                  ),
                  const _CallButton(
                    icon: Icons.dialpad_rounded,
                    label: 'Keypad',
                  ),
                  _CallButton(
                    icon: Icons.volume_up_rounded,
                    label: 'Speaker',
                    active: _speaker,
                    onTap: () => _toggleSpeaker(0.35),
                  ),
                  const _CallButton(icon: Icons.add_call, label: 'Add call'),
                  const _CallButton(
                    icon: Icons.videocam_rounded,
                    label: 'Video',
                  ),
                  const _CallButton(icon: Icons.pause_rounded, label: 'Hold'),
                ],
              ),
            ),
            const SizedBox(height: 20),
            _CallButton(
              icon: Icons.call_end_rounded,
              color: callRed,
              size: 74,
              onTap: _hangUp,
            ),
            const SizedBox(height: 40),
          ],
        ),
      ),
    );
  }
}

class _CallButton extends StatelessWidget {
  const _CallButton({
    required this.icon,
    this.label,
    this.onTap,
    this.color,
    this.active = false,
    this.size = 60,
  });

  final IconData icon;
  final String? label;
  final VoidCallback? onTap;
  final Color? color;
  final bool active;
  final double size;

  @override
  Widget build(BuildContext context) {
    final bg =
        color ?? (active ? Colors.white : Colors.white.withValues(alpha: 0.18));
    final fg = color != null
        ? Colors.white
        : (active ? Colors.black : Colors.white);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Material(
          color: bg,
          shape: const CircleBorder(),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onTap ?? () {},
            child: SizedBox(
              width: size,
              height: size,
              child: Icon(icon, color: fg, size: size * 0.45),
            ),
          ),
        ),
        if (label != null) ...[
          const SizedBox(height: 6),
          Text(
            label!,
            style: _sys.copyWith(fontSize: 13, color: Colors.white70),
          ),
        ],
      ],
    );
  }
}
