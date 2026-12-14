import SwiftUI

extension Backup {
    var timestamp: String {
        Date(timeIntervalSince1970: Double(created_at) / 1000).formatted(date: .abbreviated, time: .standard)
    }

    @MainActor static func create(client: CoreClient, flush: @MainActor () async throws -> Void) async throws {
        try await flush()
        let _: Backup = try await client.call("backup_now", Empty())
    }
}

struct SettingsView: View {
    let sync: SyncClient?
    let client: CoreClient
    let modules: [NoteModule]
    let setChapterNumbering: (String, Bool) async throws -> Void
    let flushEditor: @MainActor () async throws -> Void
    let restored: () async -> Void
    @AppStorage("skipCardsCreatedToday") private var skipCardsCreatedToday = false
    @AppStorage("sidebarSectionsEnabled") private var sidebarSectionsEnabled = false
    @Environment(\.dismiss) private var dismiss
    @State private var backups: [Backup]?
    @State private var selected: Backup?
    @State private var error: String?
    @State private var busy = false
    /// "Memnoter 0.1.2, build 2710db3"; the stamp is written by scripts/build-ios-web.sh.
    private static let versionLine: String = {
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        let stamp = Bundle.main.url(forResource: "build-stamp", withExtension: "txt", subdirectory: "Web")
            .flatMap { try? String(contentsOf: $0, encoding: .utf8) }?
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return ["Memnoter \(version)", stamp.map { "build \($0)" }].compactMap { $0 }.joined(separator: ", ")
    }()
    var body: some View {
        NavigationStack {
            List {
                Section {
                    Toggle("Skip cards added to this device today", isOn: $skipCardsCreatedToday)
                } header: {
                    Text("Review")
                } footer: {
                    Text("Unreviewed cards first indexed on this device today become available after local midnight, including cards from older synced notes.")
                }
                Section("Navigation") { Toggle("Sections in the sidebar", isOn: $sidebarSectionsEnabled) }
                if let sync { SyncSettingsView(sync: sync) }
                Section {
                    if modules.isEmpty {
                        Text("No modules yet.").foregroundStyle(.secondary)
                    } else {
                        ForEach(modules) { module in
                            Toggle(module.name, isOn: Binding(
                                get: { module.heading_numbering },
                                set: { enabled in run { try await setChapterNumbering(module.id, enabled) } }
                            ))
                        }
                    }
                } header: {
                    Text("Chapter numbering")
                } footer: {
                    Text("Number headings (1, 1.1, 2 …) in a module's notes and outline. The numbers are only shown on screen and never added to the note text.")
                }
                Section("Backups") {
                    Button("Back up now") { run { try await Backup.create(client: client, flush: flushEditor); try await load() } }
                    if backups?.isEmpty == true {
                        Text("No backups yet.").foregroundStyle(.secondary)
                    }
                    ForEach(backups ?? []) { backup in
                        Button { selected = backup } label: {
                            ViewThatFits(in: .horizontal) {
                                HStack {
                                    Text(backup.timestamp).fixedSize()
                                    Spacer()
                                    Text("Restore…").fixedSize()
                                }
                                VStack(alignment: .leading) {
                                    Text(backup.timestamp)
                                    Text("Restore…")
                                }
                            }
                        }.disabled(sync?.ownershipQuarantined == true)
                    }
                }
                Section("About") {
                    Text(Self.versionLine).foregroundStyle(.secondary)
                    Link("Privacy Policy", destination: URL(string: "https://memnoter.com/privacy")!)
                    Link("Support", destination: URL(string: "https://memnoter.com/support")!)
                }
            }.disabled(busy).navigationTitle("Settings")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() }.disabled(busy) }
                }
                .task { run { try await load() } }
                .confirmationDialog("Replace current notes with the backup from \(selected?.timestamp ?? "")?",
                                    isPresented: Binding(get: { selected != nil }, set: { if !$0 { selected = nil } }),
                                    titleVisibility: .visible, presenting: selected) { backup in
                    Button("Restore backup", role: .destructive) { run {
                        sync?.pause()
                        defer { sync?.resume() }
                        try await sync?.requireRecoveryClear()
                        try await flushEditor()
                        try await client.write("restore_backup", BackupArgs(id: backup.id))
                        await restored(); dismiss()
                    } }
                }
        }.interactiveDismissDisabled(busy)
            .tint(Color("BrandAccent"))
            .alert("Memnoter", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
                Button("OK") { error = nil }
            } message: { Text(error ?? "") }
    }
    func load() async throws { backups = try await client.call("list_backups", Empty()) as [Backup] }
    func run(_ operation: @escaping @MainActor () async throws -> Void) {
        guard !busy else { return }
        busy = true
        Task { defer { busy = false }; do { try await operation() } catch { self.error = String(describing: error) } }
    }
}
