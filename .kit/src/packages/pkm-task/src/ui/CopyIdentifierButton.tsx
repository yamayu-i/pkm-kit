import { Notice } from "obsidian";
import { COPY_IDENTIFIER_LABEL, copyIdentifier } from "../../../shared/src/identifier.ts";
import { Icon } from "./Icon";

/** AI に渡せる識別子をコピーする（ADR-0264） */
export function copyIdentifierNow(identifier: string): void {
	void copyIdentifier(identifier, navigator.clipboard, (m) => new Notice(m));
}

/** 識別子をコピーする小さなアイコンボタン（ADR-0264）。メタの行の右端に置く */
export function CopyIdentifierButton(props: { identifier: string }) {
	const label = `${COPY_IDENTIFIER_LABEL} (${props.identifier})`;
	return (
		<button type="button" class="vt-icon-button vt-copy-id" aria-label={label} title={label} onClick={() => copyIdentifierNow(props.identifier)}>
			<Icon name="copy" />
		</button>
	);
}
