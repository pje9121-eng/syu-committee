"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import SectionList from "@/components/agenda/section-list";
import type { AgendaSection } from "@/components/agenda/section-card";
import type { AgendaContent, AgendaTemplate } from "@/lib/agenda-types";
import { blocksToSections, sectionsToContent } from "@/lib/agenda-sections-io";

interface AgendaContentEditorProps {
  value: AgendaContent;
  onChange: (content: AgendaContent) => void;
  templates?: AgendaTemplate[];
  onGeneratePdf?: () => Promise<void>;
  onPreview?: () => void;
}

export function AgendaContentEditor({
  value,
  onChange,
  templates = [],
}: AgendaContentEditorProps) {
  const [sections, setSections] = useState<AgendaSection[]>(() => blocksToSections(value));
  const lastEmittedRef = useRef<string>("");

  useEffect(() => {
    const valueKey = JSON.stringify(value.blocks);
    if (valueKey !== lastEmittedRef.current) {
      setSections(blocksToSections(value));
    }
  }, [value]);

  const handleSectionsChange = useCallback(
    (newSections: AgendaSection[]) => {
      setSections(newSections);
      const newContent = sectionsToContent(newSections);
      lastEmittedRef.current = JSON.stringify(newContent.blocks);
      onChange(newContent);
    },
    [onChange]
  );

  const templateItems = templates.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    contentJson: t.contentJson,
    isActive: t.isActive,
  }));

  return (
    <SectionList
      sections={sections}
      onChange={handleSectionsChange}
      onExcelUpload={() => {}}
      templates={templateItems}
      showDropdownButton={true}
    />
  );
}
