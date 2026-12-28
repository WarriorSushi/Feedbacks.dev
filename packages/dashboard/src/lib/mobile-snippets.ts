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
      subtitle: 'Zero native dependencies. Uses fetch + FormData with automatic iOS/Android context and MRR attribution.',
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
  customer?: { userId?: string; email?: string; plan?: string; mrr?: number }
  screenshotUri?: string
}

export async function submitMobileFeedback(input: MobileFeedbackPayload) {
  const mobile = {
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    os_version: String(Platform.Version),
    device: input.device || Platform.OS,
    app_version: input.appVersion || '1.0.0',
    build_number: input.buildNumber || '1',
    screen: input.screen || 'unknown',
  }

  if (input.screenshotUri) {
    const form = new FormData()
    form.append('apiKey', FEEDBACKS_KEY)
    form.append('message', input.message)
    if (input.type) form.append('type', input.type)
    if (input.email) form.append('email', input.email)
    if (input.rating) form.append('rating', String(input.rating))
    form.append('mobile', JSON.stringify(mobile))
    if (input.customer) form.append('customer', JSON.stringify(input.customer))
    form.append('screenshot', {
      uri: input.screenshotUri,
      name: 'screenshot.jpg',
      type: 'image/jpeg',
    } as unknown as Blob)
    const res = await fetch(FEEDBACKS_API, { method: 'POST', body: form })
    if (!res.ok) throw new Error('Failed to send feedback')
    return res.json()
  }

  const res = await fetch(FEEDBACKS_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      apiKey: FEEDBACKS_KEY,
      message: input.message,
      type: input.type || 'bug',
      rating: input.rating,
      email: input.email || input.customer?.email,
      mobile,
      customer: input.customer,
    }),
  })
  if (!res.ok) throw new Error('Failed to send feedback')
  return res.json()
}`,
      sheetCode: `import React, { useState } from 'react'
import { Modal, View, Text, TextInput, Pressable, StyleSheet } from 'react-native'
import { submitMobileFeedback } from '../lib/feedbacksClient'

export function FeedbackSheet({ visible, onClose, screen, user }: {
  visible: boolean
  onClose: () => void
  screen?: string
  user?: { id: string; email?: string; plan?: string; mrr?: number }
}) {
  const [message, setMessage] = useState('')
  const [type, setType] = useState<'bug' | 'idea' | 'praise'>('bug')
  const [sending, setSending] = useState(false)

  const handleSend = async () => {
    if (message.trim().length < 2) return
    setSending(true)
    try {
      await submitMobileFeedback({
        message: message.trim(),
        type,
        screen,
        customer: user ? { userId: user.id, email: user.email, plan: user.plan, mrr: user.mrr } : undefined,
      })
      setMessage('')
      onClose()
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.card}>
          <Text style={s.title}>Send Feedback</Text>
          <View style={s.row}>
            {(['bug', 'idea', 'praise'] as const).map((t) => (
              <Pressable key={t} onPress={() => setType(t)} style={[s.pill, type === t && s.pillActive]}>
                <Text style={type === t ? s.pillTextActive : s.pillText}>{t.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={s.input}
            multiline
            placeholder="What happened or what should we build?"
            value={message}
            onChangeText={setMessage}
          />
          <View style={s.actions}>
            <Pressable onPress={onClose} style={s.cancel}><Text>Cancel</Text></Pressable>
            <Pressable onPress={handleSend} disabled={sending} style={s.submit}>
              <Text style={s.submitText}>{sending ? 'Sending...' : 'Send'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  card: { backgroundColor: '#fff', padding: 20, gap: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: '#ddd' },
  pillActive: { backgroundColor: '#1E1E1E', borderColor: '#1E1E1E' },
  pillText: { fontSize: 12, color: '#333' },
  pillTextActive: { fontSize: 12, color: '#F386A1', fontWeight: '700' },
  input: { minHeight: 96, borderWidth: 1, borderColor: '#ddd', padding: 12, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  cancel: { padding: 10 },
  submit: { backgroundColor: '#1E1E1E', paddingHorizontal: 18, paddingVertical: 10 },
  submitText: { color: '#fff', fontWeight: '600' },
})`,
      aiPrompt: `Integrate feedbacks.dev into my React Native / Expo app:
1. Create lib/feedbacksClient.ts posting to ${apiUrl} with publishable key "${projectKey}".
2. Automatically attach mobile metadata (platform, os_version, device, app_version from expo-constants/Application, current route screen) and customer MRR/plan from my auth state.
3. Add a drop-in <FeedbackSheet /> trigger in Settings / Help and send one test submission.`,
    },
    {
      id: 'flutter',
      label: 'Flutter',
      subtitle: 'Pure Dart HTTP client + Material bottom sheet. Works on iOS & Android with package_info_plus.',
      clientFile: 'lib/services/feedbacks_client.dart',
      clientLanguage: 'dart',
      sheetFile: 'lib/widgets/feedback_sheet.dart',
      sheetLanguage: 'dart',
      clientCode: `import 'dart:convert';
import 'dart:io';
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
    String appVersion = '1.0.0',
    String buildNumber = '1',
    Map<String, dynamic>? customer,
  }) async {
    final res = await http.post(
      Uri.parse(endpoint),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'apiKey': projectKey,
        'message': message.trim(),
        'type': type,
        if (rating != null) 'rating': rating,
        if (email != null && email.isNotEmpty) 'email': email.trim(),
        'mobile': {
          'platform': Platform.isIOS ? 'ios' : 'android',
          'os_version': Platform.operatingSystemVersion,
          'app_version': appVersion,
          'build_number': buildNumber,
          if (screen != null) 'screen': screen,
        },
        if (customer != null) 'customer': customer,
      }),
    );
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('Feedback failed (\${res.statusCode})');
    }
  }
}`,
      sheetCode: `import 'package:flutter/material.dart';
import '../services/feedbacks_client.dart';

Future<void> showFeedbackSheet(BuildContext context, {String? screen, Map<String, dynamic>? customer}) {
  final controller = TextEditingController();
  String type = 'bug';
  bool sending = false;

  return showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => Padding(
        padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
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
              ],
              selected: {type},
              onSelectionChanged: (v) => setState(() => type = v.first),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              maxLines: 4,
              decoration: const InputDecoration(
                border: OutlineInputBorder(),
                hintText: 'What happened or what would help?',
              ),
            ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: sending ? null : () async {
                if (controller.text.trim().length < 2) return;
                setState(() => sending = true);
                try {
                  await FeedbacksClient.submit(message: controller.text, type: type, screen: screen, customer: customer);
                  if (ctx.mounted) Navigator.pop(ctx);
                } finally {
                  setState(() => sending = false);
                }
              },
              child: Text(sending ? 'Sending...' : 'Send Feedback'),
            ),
          ],
        ),
      ),
    ),
  );
}`,
      aiPrompt: `Add feedbacks.dev feedback collection to my Flutter app:
1. Create lib/services/feedbacks_client.dart targeting ${apiUrl} with project key "${projectKey}".
2. Attach iOS/Android platform, OS version, app version/build from package_info_plus, and current user plan/MRR.
3. Add showFeedbackSheet(context) in my Settings / Help drawer and verify one test submission.`,
    },
    {
      id: 'ios-swift',
      label: 'iOS (Swift / SwiftUI)',
      subtitle: 'Zero third-party packages. Pure URLSession + UIDevice + Bundle auto-context + SwiftUI sheet.',
      clientFile: 'FeedbacksClient.swift',
      clientLanguage: 'swift',
      sheetFile: 'FeedbackSheetView.swift',
      sheetLanguage: 'swift',
      clientCode: `import Foundation
import UIKit

enum FeedbacksClient {
  static let projectKey = "${projectKey}"
  static let endpoint = URL(string: "${apiUrl}")!

  struct Customer: Encodable {
    var userId: String?
    var email: String?
    var plan: String?
    var mrr: Double?
  }

  static func submit(
    message: String,
    type: String = "bug",
    rating: Int? = nil,
    email: String? = nil,
    screen: String? = nil,
    customer: Customer? = nil
  ) async throws {
    let info = Bundle.main.infoDictionary
    let appVersion = info?["CFBundleShortVersionString"] as? String ?? "1.0"
    let buildNumber = info?["CFBundleVersion"] as? String ?? "1"

    var payload: [String: Any] = [
      "apiKey": projectKey,
      "message": message.trimmingCharacters(in: .whitespacesAndNewlines),
      "type": type,
      "mobile": [
        "platform": "ios",
        "device": UIDevice.current.model,
        "os_version": UIDevice.current.systemVersion,
        "app_version": appVersion,
        "build_number": buildNumber,
        "locale": Locale.current.identifier,
        "screen": screen ?? "app"
      ]
    ]
    if let rating { payload["rating"] = rating }
    if let email, !email.isEmpty { payload["email"] = email }
    if let customer {
      payload["customer"] = [
        "userId": customer.userId as Any,
        "email": customer.email as Any,
        "plan": customer.plan as Any,
        "mrr": customer.mrr as Any
      ].compactMapValues { $0 }
    }

    var req = URLRequest(url: endpoint)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.httpBody = try JSONSerialization.data(withJSONObject: payload)

    let (_, res) = try await URLSession.shared.data(for: req)
    guard let http = res as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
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

  var body: some View {
    NavigationStack {
      Form {
        Picker("Category", selection: $type) {
          Text("Bug").tag("bug")
          Text("Idea").tag("idea")
          Text("Praise").tag("praise")
        }.pickerStyle(.segmented)

        Section("Your feedback") {
          TextEditor(text: $message).frame(minHeight: 120)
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
              try? await FeedbacksClient.submit(message: message, type: type, screen: screen, customer: customer)
              sending = false
              dismiss()
            }
          }
          .disabled(sending || message.trimmingCharacters(in: .whitespacesAndNewlines).count < 2)
        }
      }
    }
  }
}`,
      aiPrompt: `Add native iOS feedback collection using feedbacks.dev in my SwiftUI app:
1. Add FeedbacksClient.swift posting to ${apiUrl} with publishable project key "${projectKey}".
2. Auto-attach UIDevice model, iOS version, Bundle version/build, current screen, and logged-in customer MRR/plan.
3. Wire FeedbackSheetView via .sheet from Settings / Profile.`,
    },
    {
      id: 'android-kotlin',
      label: 'Android (Kotlin / Compose)',
      subtitle: 'Coroutines + HttpURLConnection (zero extra SDK bloat) + Jetpack Compose ModalBottomSheet.',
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

object FeedbacksClient {
  private const val PROJECT_KEY = "${projectKey}"
  private const val ENDPOINT = "${apiUrl}"

  suspend fun submit(
    context: Context,
    message: String,
    type: String = "bug",
    email: String? = null,
    screen: String? = null,
    userId: String? = null,
    plan: String? = null,
    mrr: Double? = null,
  ) = withContext(Dispatchers.IO) {
    val pkgInfo = context.packageManager.getPackageInfo(context.packageName, 0)
    val payload = JSONObject().apply {
      put("apiKey", PROJECT_KEY)
      put("message", message.trim())
      put("type", type)
      if (!email.isNullOrBlank()) put("email", email.trim())
      put("mobile", JSONObject().apply {
        put("platform", "android")
        put("device", "\${Build.MANUFACTURER} \${Build.MODEL}".trim())
        put("os_version", Build.VERSION.RELEASE)
        put("app_version", pkgInfo.versionName ?: "1.0.0")
        put("build_number", pkgInfo.longVersionCode.toString())
        if (!screen.isNullOrBlank()) put("screen", screen)
      })
      if (userId != null || email != null || plan != null || mrr != null) {
        put("customer", JSONObject().apply {
          if (userId != null) put("userId", userId)
          if (email != null) put("email", email)
          if (plan != null) put("plan", plan)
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
    conn.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
    if (conn.responseCode !in 200..299) {
      throw IllegalStateException("Feedback submission failed: HTTP \${conn.responseCode}")
    }
  }
}`,
      sheetCode: `package dev.feedbacks.client

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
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

  ModalBottomSheet(onDismissRequest = onDismiss) {
    Column(modifier = Modifier.fillMaxWidth().padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
      Text("Send Feedback", style = MaterialTheme.typography.titleMedium)
      Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf("bug", "idea", "praise").forEach { item ->
          FilterChip(selected = type == item, onClick = { type = item }, label = { Text(item.uppercase()) })
        }
      }
      OutlinedTextField(
        value = message,
        onValueChange = { message = it },
        modifier = Modifier.fillMaxWidth().height(120.dp),
        placeholder = { Text("What happened or what should we improve?") },
      )
      Button(
        onClick = {
          scope.launch {
            sending = true
            runCatching {
              FeedbacksClient.submit(context, message, type, email, screen, userId, plan, mrr)
              onDismiss()
            }
            sending = false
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
1. Add FeedbacksClient.kt posting to ${apiUrl} using publishable key "${projectKey}".
2. Automatically attach Build.MODEL, Android OS version, PackageInfo version/build, active screen, and current customer plan/MRR.
3. Add FeedbackBottomSheet to my Settings / Help screen and verify one submission.`,
    },
  ]
}
