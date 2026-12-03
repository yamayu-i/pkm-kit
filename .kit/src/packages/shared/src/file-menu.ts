/**
 * ファイルのメニューに足す「Rename…」「Copy vault path」「Copy absolute path」（ADR-0275）。
 * Temporary files の一覧（pkm-template）と HTML の View（pkm-html）が使う
 */
import { FileSystemAdapter, Modal, Notice, Setting, type App, type Menu, type TFile } from "obsidian";
import { COPY_ABSOLUTE_PATH_LABEL, COPY_VAULT_PATH_LABEL, fileRenameTarget, RENAME_LABEL, stemEnd } from "./file-actions.ts";
import { copyIdentifier } from "./identifier.ts";
import { registerCloseKey } from "./modal-keys.ts";

/** OS の絶対パス。PC だけ（スマホのアダプターは公開の API で絶対パスを返さない） */
export function absolutePathOf(app: App, path: string): string | null {
	const adapter = app.vault.adapter;
	return adapter instanceof FileSystemAdapter ? adapter.getFullPath(path) : null;
}

function copy(text: string): void {
	void copyIdentifier(text, navigator.clipboard, (m) => new Notice(m));
}

/** メニューに 3 つの項目を足す。絶対パスは取れる端末だけ */
export function addFileActions(menu: Menu, app: App, file: TFile): void {
	menu.addItem((i) => i.setTitle(RENAME_LABEL).setIcon("pencil").onClick(() => new RenameFileModal(app, file).open()));
	menu.addItem((i) => i.setTitle(COPY_VAULT_PATH_LABEL).setIcon("copy").onClick(() => copy(file.path)));
	const absolute = absolutePathOf(app, file.path);
	if (absolute !== null) menu.addItem((i) => i.setTitle(COPY_ABSOLUTE_PATH_LABEL).setIcon("clipboard-copy").onClick(() => copy(absolute)));
}

/** 名前を入れるダイアログ。入れるたびに検査し、だめなら理由を出してボタンを止める。同じフォルダの中だけで改名する */
export class RenameFileModal extends Modal {
	private readonly file: TFile;

	constructor(app: App, file: TFile) {
		super(app);
		this.file = file;
		registerCloseKey(this);
	}

	override onOpen(): void {
		this.setTitle("Rename file");
		this.contentEl.addClass("vt-ui");
		const file = this.file;
		let value = file.name;
		const exists = (p: string) => this.app.vault.getAbstractFileByPath(p) !== null;
		const check = () => {
			const target = fileRenameTarget(file.path, value, exists);
			return "error" in target ? target.error : null;
		};
		const HINT = "File name, including the extension";
		const hint = createEl("p", { cls: "setting-item-description", text: HINT });
		let button: HTMLButtonElement | null = null;
		const update = () => {
			const error = value === file.name ? null : check();
			hint.setText(error ?? HINT);
			hint.toggleClass("mod-warning", error !== null);
			if (button) button.disabled = value === file.name || error !== null;
		};
		const run = async () => {
			const target = fileRenameTarget(file.path, value, exists);
			if ("error" in target) return;
			try {
				await this.app.fileManager.renameFile(file, target.path);
				this.close();
			} catch (e) {
				new Notice(`名前を変えられませんでした: ${e instanceof Error ? e.message : String(e)}`);
			}
		};
		new Setting(this.contentEl).setName("Name").addText((text) => {
			text.setValue(value).onChange((v) => {
				value = v.trim();
				update();
			});
			text.inputEl.addEventListener("keydown", (e) => {
				if (e.key === "Enter" && !e.isComposing) {
					e.preventDefault();
					void run();
				}
			});
			window.setTimeout(() => {
				text.inputEl.focus();
				text.inputEl.setSelectionRange(0, stemEnd(value));
			}, 0);
		});
		this.contentEl.appendChild(hint);
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((b) => {
				button = b.buttonEl;
				b.setButtonText("Rename")
					.setCta()
					.onClick(() => void run());
			});
		update();
	}

	override onClose(): void {
		this.contentEl.empty();
	}
}
