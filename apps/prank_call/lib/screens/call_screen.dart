import 'package:material_ui/material_ui.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../characters/character.dart';
import 'in_call_screen.dart';
import 'incoming_call_screen.dart';

/// A whole fake call: ringing, then talking. One route for both, so it pops
/// only when everything is over (`true` if the call was answered) and the ad
/// that follows can never cover the call.
class CallScreen extends StatefulWidget {
  const CallScreen({super.key, required this.character, required this.video});
  final Character character;
  final bool video;

  @override
  State<CallScreen> createState() => _CallScreenState();
}

class _CallScreenState extends State<CallScreen> {
  bool _answered = false;

  @override
  void initState() {
    super.initState();
    WakelockPlus.enable();
  }

  @override
  void dispose() {
    WakelockPlus.disable();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
    duration: const Duration(milliseconds: 250),
    child: _answered
        ? InCallScreen(character: widget.character, video: widget.video)
        : IncomingCallScreen(
            character: widget.character,
            video: widget.video,
            onAccept: () => setState(() => _answered = true),
          ),
  );
}
