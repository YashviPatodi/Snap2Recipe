import {useMemo, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {FileInput} from '@astryxdesign/core/FileInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import {endpoint, request} from '../engine/gemini.js';

export default function Yours({live}) {
  const [file, setFile] = useState(null);
  const [missing, setMissing] = useState({});
  const busy = live.state === 'busy';
  const sent = useMemo(() => `POST ${endpoint}\nx-goog-api-key: (your key)\n\n${JSON.stringify(request({photo: {type: 'image/jpeg', data: '(your photo)'}}), null, 2)}`, []);
  const go = () => {
    const lacks = {key: !live.key.trim(), file: !file};
    setMissing(lacks);
    if (!lacks.key && !lacks.file) live.read(file);
  };
  return (
    <section id="yours" className="band yolk">
      <div className="wrap yours">
        <div>
          <h2>Try your own photo</h2>
          <p className="lede">Paste a free key from <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>. It goes straight to Google and is forgotten when you close the tab.</p>
          <details><summary>See exactly what is sent</summary><pre tabIndex={0} aria-label="The request sent to Gemini">{sent}</pre></details>
        </div>
        <form className="sheet" onSubmit={e => { e.preventDefault(); if (!busy) go(); }}>
          <TextInput type="password" label="Your Gemini key" value={live.key} onChange={v => { live.setKey(v); setMissing(m => ({...m, key: false})); }} autoComplete="off" size="lg"
            status={missing.key ? {type: 'error', message: 'Paste your key first.'} : undefined} />
          <FileInput mode="dropzone" label="Photo of the dish" placeholder="Drop a photo here, or choose one" accept="image/*" value={file} isDisabled={busy}
            onChange={f => { setFile(Array.isArray(f) ? f[0] ?? null : f); setMissing(m => ({...m, file: false})); }} status={missing.file ? {type: 'error', message: 'Choose a photo first.'} : undefined} />
          <div className="go">
            <Button type="submit" size="lg" variant="primary" label="Read my photo" isLoading={busy} />
            {busy && <Button size="lg" label="Stop" onClick={live.stop} />}
          </div>
          <p role="status" className="status">{busy ? live.note : ''}</p>
          {live.error && live.error.where === 'read' && <p className="trouble" role="alert">{live.error.message}</p>}
        </form>
      </div>
    </section>
  );
}
