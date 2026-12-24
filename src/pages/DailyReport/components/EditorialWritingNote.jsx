import React from 'react';
import { editorialWritingNoteCopy } from '../../../utils/logbookEditorialWritingNote.js';

export default function EditorialWritingNote({ report }) {
  const copy = editorialWritingNoteCopy(report);

  return (
    <aside
      data-editorial-writing-note
      className="mt-8 rounded-xl border border-gray-200 bg-gray-50 px-4 py-4 sm:px-5 sm:py-5"
    >
      <h2 className="text-base font-semibold text-gray-900 break-keep">{copy.title}</h2>
      <p className="mt-2 text-[15px] sm:text-base font-medium text-gray-900 leading-relaxed break-keep">
        {copy.notice}
      </p>
      <p className="mt-2 text-[15px] sm:text-base text-gray-800 leading-relaxed break-keep">
        {copy.body}
      </p>
    </aside>
  );
}
