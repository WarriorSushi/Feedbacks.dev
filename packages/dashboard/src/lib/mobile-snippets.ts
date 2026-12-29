export type MobileStackId = 'react-native' | 'flutter' | 'ios-swift' | 'android-kotlin'

export interface MobileStackGuide {
  id: MobileStackId
  label: string
  subtitle: string
  clientFile: string
  clientLanguage: string
  sheetFile: string
  sheetLanguage: string
  clientCode: string
  sheetCode: string
  aiPrompt: string
}

export function buildMobileStackGuides(projectKey: string, apiUrl: string): MobileStackGuide[] {
  return [
    {
      id: 'react-native',
      label: 'React Native / Expo',
      subtitle: 'Zero native dependencies. Uses fetch + FormData with PNG/JPEG screenshot MIME detection, custom fields, and MRR attribution.',
      clientFile: 'lib/feedbacksClient.ts',
      clientLanguage: 'tsx',
      sheetFile: 'components/FeedbackSheet.tsx',
      sheetLanguage: 'tsx',
      clientCode: `import { Platform } from 'react-native'

const FEEDBACKS_KEY = '${projectKey}'
const FEEDBACKS_API = '${apiUrl}'

export interface MobileFeedbackPayload {
  message: string
  type?: 'bug' | 'idea' | 'praise' | 'question'
  rating?: number
  email?: string
  screen?: string
  appVersion?: string
  buildNumber?: string
  device?: string
  customFields?: Record<string, string | boolean>
  customer?: { userId?: string; email?: string; plan?: string; mrr?: number }
  screenshotUri?: string
  screenshotMimeType?: 'image/png' | 'image/jpeg'
}

function inferImageMeta(uri: string, explicitMime?: 'image/png' | 'image/jpeg') {
  const isPng = explicitMime === 'image/png' || /\\.png(?:\\?|$)/i.test(uri)
  return isPng
    ? { name: 'screenshot.png', type: 'image/png' as const }
    : { name: 'screenshot.jpg', type: 'image/jpeg' as const }
}

export async function submitMobileFeedback(input: MobileFeedbackPayload) {
  const effectiveType = input.type || 'bug'
  const effectiveEmail = input.email?.trim() || input.customer?.email?.trim()
  const mobile = Platform.OS === 'ios' || Platform.OS === 'android'
    ? {
        platform: Platform.OS,
        os_version: String(Platform.Version),
        device: input.device || Platform.OS,
        app_version: input.appVersion || '1.0.0',
        build_number: input.buildNumber || '1',
        screen: input.screen || 'unknown',
      }
    : undefined

  if (input.screenshotUri) {
    const img = inferImageMeta(input.screenshotUri, input.screenshotMimeType)
    const form = new FormData()
    form.append('apiKey', FEEDBACKS_KEY)
    form.append('message', input.message.trim())
    form.append('type', effectiveType)
    if (effectiveEmail) form.append('email', effectiveEmail)
    if (input.rating) form.append('rating', String(input.rating))
    if (mobile) form.append('mobile', JSON.stringify(mobile))
    if (input.customer) form.append('customer', JSON.stringify(input.customer))
    if (input.customFields) form.append('customFields', JSON.stringify(input.customFields))
    form.append('screenshot', {
      uri: input.screenshotUri,
      name: img.name,
      type: img.type,
    } as unknown as Blob)
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    try {
      const res = await fetch(FEEDBACKS_API, { method: 'POST', body: form, signal: ctrl.signal })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || \`Failed to send feedback (HTTP \${res.status})\`)
      return data
    } finally {
      clearTimeout(timer)
    }
  }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15000)
  try {
    const res = await fetch(FEEDBACKS_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        apiKey: FEEDBACKS_KEY,
        message: input.message.trim(),
        type: effectiveType,
        rating: input.rating,
        email: effectiveEmail,
        mobile,
        customFields: input.customFields,
        customer: input.customer,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || \`Failed to send feedback (HTTP \${res.status})\`)
    return data
  } finally {
    clearTimeout(timer)
  }
}`,
      sheetCode: `import React, { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { submitMobileFeedback } from '../lib/feedbacksClient'

export function FeedbackSheet({ visible, onClose, screen, user }: {
  visible: boolean
  onClose: () => void
  screen?: string
  user?: { id: string; email?: string; plan?: string; mrr?: number }
}) {
  const [message, setMessage] = useState('')
  const [type, setType] = useState<'bug' | 'idea' | 'praise' | 'question'>('bug')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSend = async () => {
    if (sending || message.trim().length < 2) return
    setSending(true)
    setError(null)
    try {
      await submitMobileFeedback({
        message: message.trim(),
        type,
        screen,
        customer: user ? { userId: user.id, email: user.email, plan: user.plan, mrr: user.mrr } : undefined,
      })
      setMessage('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send feedback. Check your connection and try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={s.backdrop}
      >
        <View style={s.card}>
          <Text style={s.title}>Send Feedback</Text>
          <View style={s.row}>
            {(['bug', 'idea', 'praise', 'question'] as const).map((t) => (
              <Pressable key={t} onPress={() => setType(t)} style={[s.pill, type === t && s.pillActive]}>
                <Text style={type === t ? s.pillTextActive : s.pillText}>{t.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={s.input}
            multiline
            maxLength={2000}
            placeholder="What happened or what should we build?"
            value={message}
            onChangeText={(val) => { setMessage(val); if (error) setError(null) }}
          />
          {error ? <Text style={s.error}>{error}</Text> : null}
          <View style={s.actions}>
            <Pressable onPress={onClose} style={s.cancel}><Text>Cancel</Text></Pressable>
            <Pressable
              onPress={handleSend}
              disabled={sending || message.trim().length < 2}
              style={[s.submit, (sending || message.trim().length < 2) && s.submitDisabled]}
            >
              <Text style={s.submitText}>{sending ? 'Sending...' : 'Send'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  card: { backgroundColor: '#fff', padding: 20, paddingBottom: 32, gap: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#ddd' },
  pillActive: { backgroundColor: '#1E1E1E', borderColor: '#1E1E1E' },
  pillText: { fontSize: 11, color: '#333' },
  pillTextActive: { fontSize: 11, color: '#F386A1', fontWeight: '700' },
  input: { minHeight: 96, borderWidth: 1, borderColor: '#ddd', padding: 12, textAlignVertical: 'top' },
  error: { fontSize: 12, color: '#dc2626' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  cancel: { padding: 10 },
  submit: { backgroundColor: '#1E1E1E', paddingHorizontal: 18, paddingVertical: 10 },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: '#fff', fontWeight: '600' },
})`,
      aiPrompt: `Integrate feedbacks.dev into my React Native / Expo app:
1. Create lib/feedbacksClient.ts posting to ${apiUrl} with publishable key "${projectKey}".
2. Automatically attach mobile metadata (platform, os_version, device, app_version from expo-application/expo-constants, current route screen) and customer MRR/plan from my auth state.
3. Add a drop-in <FeedbackSheet /> trigger in Settings / Help with error handling and send one test submission.`,
    },
    {
      id: 'flutter',
      label: 'Flutter',
      subtitle: 'Lightweight Dart HTTP client (uses package:http) + Material bottom sheet with safe lifecycle cleanup and error handling.',
      clientFile: 'lib/services/feedbacks_client.dart',
      clientLanguage: 'dart',
      sheetFile: 'lib/widgets/feedback_sheet.dart',
      sheetLanguage: 'dart',
      clientCode: `import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

class FeedbacksClient {
  static const String projectKey = '${projectKey}';
  static const String endpoint = '${apiUrl}';

  static Future<void> submit({
    required String message,
    String type = 'bug',
    int? rating,
    String? email,
    String? screen,
    String? device,
    String appVersion = '1.0.0',
    String buildNumber = '1',
    Map<String, dynamic>? customFields,
    Map<String, dynamic>? customer,
  }) async {
    final effectiveEmail = (email != null && email.trim().isNotEmpty)
        ? email.trim()
        : (customer?['email'] as String?)?.trim();
    final isNativeMobile = !kIsWeb &&
        (defaultTargetPlatform == TargetPlatform.iOS ||
            defaultTargetPlatform == TargetPlatform.android);

    final res = await http
        .post(
          Uri.parse(endpoint),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'apiKey': projectKey,
            'message': message.trim(),
            'type': type,
            if (rating != null) 'rating': rating,
            if (effectiveEmail != null && effectiveEmail.isNotEmpty) 'email': effectiveEmail,
            if (isNativeMobile)
              'mobile': {
                'platform': defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android',
                if (device != null && device.isNotEmpty) 'device': device,
                'app_version': appVersion,
                'build_number': buildNumber,
                if (screen != null) 'screen': screen,
              },
            if (customFields != null && customFields.isNotEmpty) 'customFields': customFields,
            if (customer != null) 'customer': customer,
          }),
        )
        .timeout(const Duration(seconds: 12));

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('Feedback failed (\${res.statusCode})');
    }
  }
}`,
      sheetCode: `import 'package:flutter/material.dart';
import '../services/feedbacks_client.dart';

Future<void> showFeedbackSheet(
  BuildContext context, {
  String? screen,
  Map<String, dynamic>? customer,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (ctx) => _FeedbackSheetContent(screen: screen, customer: customer),
  );
}

class _FeedbackSheetContent extends StatefulWidget {
  const _FeedbackSheetContent({this.screen, this.customer});
  final String? screen;
  final Map<String, dynamic>? customer;

  @override
  State<_FeedbackSheetContent> createState() => _FeedbackSheetContentState();
}

class _FeedbackSheetContentState extends State<_FeedbackSheetContent> {
  final TextEditingController _controller = TextEditingController();
  String _type = 'bug';
  bool _sending = false;
  String? _errorMessage;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_sending || _controller.text.trim().length < 2) return;
    setState(() {
      _sending = true;
      _errorMessage = null;
    });
    try {
      await FeedbacksClient.submit(
        message: _controller.text,
        type: _type,
        screen: widget.screen,
        customer: widget.customer,
      );
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) {
        setState(() => _errorMessage = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final canSend = !_sending && _controller.text.trim().length >= 2;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(context).viewInsets.bottom + 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text('Send Feedback', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          const SizedBox(height: 12),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'bug', label: Text('Bug')),
              ButtonSegment(value: 'idea', label: Text('Idea')),
              ButtonSegment(value: 'praise', label: Text('Praise')),
              ButtonSegment(value: 'question', label: Text('Ask')),
            ],
            selected: {_type},
            onSelectionChanged: (v) => setState(() => _type = v.first),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _controller,
            maxLines: 4,
            maxLength: 2000,
            onChanged: (_) => setState(() => _errorMessage = null),
            decoration: const InputDecoration(
              border: OutlineInputBorder(),
              hintText: 'What happened or what would help?',
            ),
          ),
          if (_errorMessage != null) ...[
            const SizedBox(height: 8),
            Text(_errorMessage!, style: TextStyle(color: Theme.of(context).colorScheme.error, fontSize: 12)),
          ],
          const SizedBox(height: 12),
          FilledButton(
            onPressed: canSend ? _submit : null,
            child: Text(_sending ? 'Sending...' : 'Send Feedback'),
          ),
        ],
      ),
    );
  }
}`,
      aiPrompt: `Add feedbacks.dev feedback collection to my Flutter app:
1. Ensure package:http is in pubspec.yaml and create lib/services/feedbacks_client.dart targeting ${apiUrl} with project key "${projectKey}".
2. Pass appVersion/buildNumber from package_info_plus, device model from device_info_plus, and current user plan/MRR.
3. Add showFeedbackSheet(context) in my Settings / Help drawer and verify one test submission.`,
    },
    {
      id: 'ios-swift',
      label: 'iOS (Swift / SwiftUI)',
      subtitle: 'Zero third-party packages. Swift 6 concurrency-safe Encodable + JSONEncoder + URLSession + SwiftUI sheet.',
      clientFile: 'FeedbacksClient.swift',
      clientLanguage: 'swift',
      sheetFile: 'FeedbackSheetView.swift',
      sheetLanguage: 'swift',
      clientCode: `import Foundation
import UIKit

enum FeedbacksClient {
  static let projectKey = "${projectKey}"
  static let endpointURL = "${apiUrl}"

  struct Customer: Encodable, Sendable {
    var userId: String?
    var email: String?
    var name: String?
    var company: String?
    var plan: String?
    var mrr: Double?
  }

  private struct MobileContext: Encodable {
    let platform: String
    let device: String
    let os_version: String
    let app_version: String
    let build_number: String
    let locale: String
    let screen: String
  }

  private struct FeedbackPayload: Encodable {
    let apiKey: String
    let message: String
    let type: String
    let rating: Int?
    let email: String?
    let mobile: MobileContext
    let customFields: [String: String]?
    let customer: Customer?
  }

  @MainActor
  private static func currentDeviceSnapshot(screen: String?) -> MobileContext {
    let info = Bundle.main.infoDictionary
    let appVersion = info?["CFBundleShortVersionString"] as? String ?? "1.0"
    let buildNumber = info?["CFBundleVersion"] as? String ?? "1"
    return MobileContext(
      platform: "ios",
      device: UIDevice.current.model,
      os_version: UIDevice.current.systemVersion,
      app_version: appVersion,
      build_number: buildNumber,
      locale: Locale.current.identifier,
      screen: screen ?? "app"
    )
  }

  static func submit(
    message: String,
    type: String = "bug",
    rating: Int? = nil,
    email: String? = nil,
    screen: String? = nil,
    customFields: [String: String]? = nil,
    customer: Customer? = nil
  ) async throws {
    let mobile = await currentDeviceSnapshot(screen: screen)
    let trimmedEmail = email?.trimmingCharacters(in: .whitespacesAndNewlines)
    let effectiveEmail = (trimmedEmail?.isEmpty == false) ? trimmedEmail : customer?.email

    let payload = FeedbackPayload(
      apiKey: projectKey,
      message: message.trimmingCharacters(in: .whitespacesAndNewlines),
      type: type,
      rating: rating,
      email: effectiveEmail,
      mobile: mobile,
      customFields: customFields,
      customer: customer
    )

    guard let endpoint = URL(string: endpointURL) else {
      throw URLError(.badURL)
    }
    var req = URLRequest(url: endpoint)
    req.httpMethod = "POST"
    req.timeoutInterval = 12
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.httpBody = try JSONEncoder().encode(payload)

    let (data, res) = try await URLSession.shared.data(for: req)
    guard let http = res as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
      if let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
         let msg = obj["error"] as? String {
        throw NSError(domain: "FeedbacksClient", code: (res as? HTTPURLResponse)?.statusCode ?? -1, userInfo: [NSLocalizedDescriptionKey: msg])
      }
      throw URLError(.badServerResponse)
    }
  }
}`,
      sheetCode: `import SwiftUI

struct FeedbackSheetView: View {
  @Environment(\\.dismiss) private var dismiss
  var screen: String = "Settings"
  var customer: FeedbacksClient.Customer? = nil

  @State private var message = ""
  @State private var type = "bug"
  @State private var sending = false
  @State private var errorMessage: String?

  var body: some View {
    NavigationStack {
      Form {
        Picker("Category", selection: $type) {
          Text("Bug").tag("bug")
          Text("Idea").tag("idea")
          Text("Praise").tag("praise")
          Text("Question").tag("question")
        }.pickerStyle(.segmented)

        Section("Your feedback") {
          TextEditor(text: $message)
            .frame(minHeight: 120)
            .onChange(of: message) { next in
              if next.count > 2000 { message = String(next.prefix(2000)) }
              errorMessage = nil
            }
        }

        if let errorMessage {
          Section {
            Text(errorMessage)
              .font(.footnote)
              .foregroundStyle(.red)
          }
        }
      }
      .navigationTitle("Send Feedback")
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Cancel") { dismiss() }
        }
        ToolbarItem(placement: .confirmationAction) {
          Button(sending ? "Sending..." : "Send") {
            Task {
              sending = true
              errorMessage = nil
              do {
                try await FeedbacksClient.submit(
                  message: message,
                  type: type,
                  screen: screen,
                  customer: customer
                )
                dismiss()
              } catch {
                errorMessage = "Could not send feedback. Check your connection and try again."
              }
              sending = false
            }
          }
          .disabled(sending || message.trimmingCharacters(in: .whitespacesAndNewlines).count < 2)
        }
      }
    }
  }
}`,
      aiPrompt: `Add native iOS feedback collection using feedbacks.dev in my SwiftUI app:
1. Add FeedbacksClient.swift (Swift 6 safe Encodable + JSONEncoder) posting to ${apiUrl} with publishable project key "${projectKey}".
2. Auto-attach UIDevice info, iOS version, Bundle version/build, current screen, and logged-in customer MRR/plan.
3. Wire FeedbackSheetView via .sheet from Settings / Profile with inline error feedback.`,
    },
    {
      id: 'android-kotlin',
      label: 'Android (Kotlin / Compose)',
      subtitle: 'Coroutines + HttpURLConnection (minSdk 21+ safe, clean disconnect) + edge-to-edge Jetpack Compose ModalBottomSheet.',
      clientFile: 'FeedbacksClient.kt',
      clientLanguage: 'kotlin',
      sheetFile: 'FeedbackBottomSheet.kt',
      sheetLanguage: 'kotlin',
      clientCode: `package dev.feedbacks.client

import android.content.Context
import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale

object FeedbacksClient {
  private const val PROJECT_KEY = "${projectKey}"
  private const val ENDPOINT = "${apiUrl}"

  @Suppress("DEPRECATION")
  private fun readBuildNumber(context: Context): Pair<String, String> {
    val pkgInfo = context.packageManager.getPackageInfo(context.packageName, 0)
    val versionName = pkgInfo.versionName ?: "1.0.0"
    val buildCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      pkgInfo.longVersionCode.toString()
    } else {
      pkgInfo.versionCode.toString()
    }
    return versionName to buildCode
  }

  suspend fun submit(
    context: Context,
    message: String,
    type: String = "bug",
    rating: Int? = null,
    email: String? = null,
    screen: String? = null,
    customFields: Map<String, Any>? = null,
    userId: String? = null,
    plan: String? = null,
    mrr: Double? = null,
  ) = withContext(Dispatchers.IO) {
    val (appVersion, buildNumber) = readBuildNumber(context)
    val payload = JSONObject().apply {
      put("apiKey", PROJECT_KEY)
      put("message", message.trim())
      put("type", type)
      if (rating != null) put("rating", rating)
      if (!email.isNullOrBlank()) put("email", email.trim())
      put("mobile", JSONObject().apply {
        put("platform", "android")
        put("device", "\${Build.MANUFACTURER} \${Build.MODEL}".trim())
        put("os_version", Build.VERSION.RELEASE)
        put("app_version", appVersion)
        put("build_number", buildNumber)
        put("locale", Locale.getDefault().toLanguageTag())
        if (!screen.isNullOrBlank()) put("screen", screen)
      })
      if (!customFields.isNullOrEmpty()) {
        put("customFields", JSONObject(customFields))
      }
      if (!userId.isNullOrBlank() || !email.isNullOrBlank() || !plan.isNullOrBlank() || mrr != null) {
        put("customer", JSONObject().apply {
          if (!userId.isNullOrBlank()) put("userId", userId.trim())
          if (!email.isNullOrBlank()) put("email", email.trim())
          if (!plan.isNullOrBlank()) put("plan", plan.trim())
          if (mrr != null) put("mrr", mrr)
        })
      }
    }

    val conn = (URL(ENDPOINT).openConnection() as HttpURLConnection).apply {
      requestMethod = "POST"
      doOutput = true
      setRequestProperty("Content-Type", "application/json")
      connectTimeout = 8000
      readTimeout = 8000
    }
    try {
      conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
      val code = conn.responseCode
      val stream = if (code in 200..299) conn.inputStream else conn.errorStream
      stream?.use { it.readBytes() }
      if (code !in 200..299) {
        throw IllegalStateException("Feedback submission failed: HTTP $code")
      }
    } finally {
      conn.disconnect()
    }
  }
}`,
      sheetCode: `package dev.feedbacks.client

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedbackBottomSheet(
  onDismiss: () -> Unit,
  screen: String = "Main",
  userId: String? = null,
  email: String? = null,
  plan: String? = null,
  mrr: Double? = null,
) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  var message by remember { mutableStateOf("") }
  var type by remember { mutableStateOf("bug") }
  var sending by remember { mutableStateOf(false) }
  var errorMessage by remember { mutableStateOf<String?>(null) }

  ModalBottomSheet(onDismissRequest = onDismiss) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .navigationBarsPadding()
        .imePadding()
        .padding(horizontal = 20.dp, vertical = 16.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Text("Send Feedback", style = MaterialTheme.typography.titleMedium)
      Row(
        modifier = Modifier.horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        listOf("bug", "idea", "praise", "question").forEach { item ->
          FilterChip(selected = type == item, onClick = { type = item }, label = { Text(item.uppercase()) })
        }
      }
      OutlinedTextField(
        value = message,
        onValueChange = { if (it.length <= 2000) message = it; errorMessage = null },
        modifier = Modifier.fillMaxWidth().height(120.dp),
        placeholder = { Text("What happened or what should we improve?") },
      )
      errorMessage?.let { err ->
        Text(err, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
      }
      Button(
        onClick = {
          scope.launch {
            sending = true
            errorMessage = null
            try {
              FeedbacksClient.submit(context, message, type, email = email, screen = screen, userId = userId, plan = plan, mrr = mrr)
              onDismiss()
            } catch (e: CancellationException) {
              throw e
            } catch (e: Exception) {
              errorMessage = e.message ?: "Could not send feedback. Check your connection and try again."
            } finally {
              sending = false
            }
          }
        },
        enabled = !sending && message.trim().length >= 2,
        modifier = Modifier.fillMaxWidth(),
      ) {
        Text(if (sending) "Sending..." else "Send Feedback")
      }
    }
  }
}`,
      aiPrompt: `Add native Android feedback collection with feedbacks.dev in my Kotlin / Jetpack Compose app:
1. Add FeedbacksClient.kt (minSdk 21+ compatible) posting to ${apiUrl} using publishable key "${projectKey}".
2. Automatically attach Build.MODEL, Android OS version, PackageInfo version/build, active screen, and current customer plan/MRR.
3. Add FeedbackBottomSheet to my Settings / Help screen with error feedback and verify one submission.`,
    },
  ]
}
