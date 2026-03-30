import type { AgendaSection, TableCell } from "@/components/agenda/section-card";
import type { AgendaBlock, AgendaContent, AgendaParagraphBlock } from "@/lib/agenda-types";
import { normalizeTableRows } from "@/lib/agenda-content-display";

export function blocksToSections(content: AgendaContent): AgendaSection[] {
  if (content.sections && Array.isArray(content.sections) && content.sections.length > 0) {
    return content.sections.map((s, i) => ({
      ...(s as AgendaSection),
      id: (s as AgendaSection).id || `section-loaded-${i}`,
    }));
  }

  const blocks = content.blocks || [];
  return blocks.map((block, index) => {
    if (block.type === "table") {
      return {
        id: `section-loaded-${index}`,
        title: block.caption || "표",
        content: "",
        order: index,
        sectionType: "table" as const,
        tableData: {
          caption: block.caption || "",
          columns: block.columns,
          rows: normalizeTableRows(block.rows) as TableCell[][],
        },
      };
    }
    const pb = block as AgendaParagraphBlock & { title?: string; content?: string };
    const apiTitle = pb.title != null ? String(pb.title).trim() : "";
    if (apiTitle) {
      return {
        id: `section-loaded-${index}`,
        title: apiTitle,
        content: String(pb.text ?? pb.content ?? "").trim(),
        order: index,
        sectionType: "paragraph" as const,
        isRequired: index < 2,
      };
    }
    const lines = (pb.text || "").split("\n");
    const title = (lines[0] || "").replace(/^\d+\.\s*/, "").trim();
    const bodyContent = lines.slice(1).join("\n").trim();
    return {
      id: `section-loaded-${index}`,
      title: title || `섹션 ${index + 1}`,
      content: bodyContent,
      order: index,
      sectionType: "paragraph" as const,
      isRequired: index < 2,
    };
  });
}

export function sectionsToContent(sections: AgendaSection[]): AgendaContent {
  const blocks: AgendaBlock[] = [];

  for (const section of sections) {
    if (section.sectionType === "table") {
      blocks.push({
        type: "table",
        caption: section.title,
        columns: section.tableData?.columns || 2,
        rows: section.tableData?.rows || [],
      });
    } else if (section.sectionType === "date") {
      const dateText =
        section.isDateRange && section.dateEndContent
          ? `${section.content || ""} ~ ${section.dateEndContent}`
          : section.content || "";
      blocks.push({ type: "paragraph", text: `${section.title}\n${dateText}` });
    } else if (section.sectionType === "amount") {
      const num = Number((section.content || "").replace(/[^0-9]/g, "") || 0);
      const tail = (section.content || "").trim();
      const formatted =
        num > 0 ? num.toLocaleString("ko-KR") : tail || "—";
      blocks.push({
        type: "paragraph",
        text: `금액(원) : ${formatted}`,
      });
    } else if (section.sectionType === "dropdown") {
      const selectedLabel =
        section.dropdownOptions?.find((o) => o.value === section.content)?.label ||
        section.content ||
        "";
      blocks.push({ type: "paragraph", text: `${section.title}\n${selectedLabel}` });
    } else if (section.sectionType === "estimate") {
      const vendors = section.estimateVendors || [];
      if (vendors.length > 0) {
        const headerRow = [
          { text: "선정", isHeader: true, align: "center" as const },
          { text: "업체명", isHeader: true, align: "center" as const },
          {
            text: "견적금액",
            headerSubtext: "원 · VAT 포함",
            isHeader: true,
            align: "center" as const,
            columnKind: "money" as const,
          },
        ];
        const dataRows = vendors.map((v) => {
          const selected = !!v.isSelected;
          const n = Number(String(v.amount || "").replace(/[^0-9]/g, "") || 0);
          const amtLine =
            n > 0
              ? `금액(원) : ${n.toLocaleString("ko-KR")}`
              : "금액(원) : —";
          return [
            {
              text: selected ? "● 선정" : "—",
              align: "center" as const,
              bold: selected,
              rowTone: selected
                ? ("selected" as const)
                : ("neutral" as const),
            },
            {
              text: (v.name || "").trim() || "—",
              align: "center" as const,
              rowTone: selected
                ? ("selected" as const)
                : ("neutral" as const),
            },
            {
              text: amtLine,
              align: "center" as const,
              columnKind: "money" as const,
              rowTone: selected
                ? ("selected" as const)
                : ("neutral" as const),
            },
          ];
        });
        blocks.push({
          type: "table",
          caption: section.title
            ? `${section.title} · 견적 비교`
            : "견적 비교",
          columns: 3,
          rows: [headerRow, ...dataRows],
        });
      } else {
        blocks.push({
          type: "paragraph",
          text: section.title
            ? `${section.title}\n(견적 업체 없음)`
            : "(견적 업체 없음)",
        });
      }
    } else {
      const t = (section.title || "").trim();
      const body = String(section.content ?? "").trim();
      if (t === "계정과목" || t === "업체선정방법") {
        blocks.push({
          type: "paragraph",
          text: `${t}: ${body || "—"}`,
        });
      } else {
        blocks.push({
          type: "paragraph",
          text: section.title ? `${section.title}\n${section.content}` : section.content,
        });
      }
    }
  }

  return { blocks, sections };
}
