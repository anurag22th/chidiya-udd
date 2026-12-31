// Question this page answers: can a device run speech recognition while the
// same microphone is being streamed over WebRTC? Some Android phones cannot.

const TEST_MS = 8000;

const logEl = document.querySelector<HTMLDivElement>('#log')!;
const verdictEl = document.querySelector<HTMLParagraphElement>('#verdict')!;
const langEl = document.querySelector<HTMLSelectElement>('#lang')!;
const buttons = document.querySelectorAll('button');

function log(line: string) {
  logEl.textContent += line + '\n';
}

/** Sends the mic through a real WebRTC connection that ends in this same page. */
async function loopbackCall(stream: MediaStream) {
  const sender = new RTCPeerConnection();
  const receiver = new RTCPeerConnection();
  sender.onicecandidate = (e) => e.candidate && receiver.addIceCandidate(e.candidate);
  receiver.onicecandidate = (e) => e.candidate && sender.addIceCandidate(e.candidate);
  stream.getTracks().forEach((track) => sender.addTrack(track, stream));

  await sender.setLocalDescription();
  await receiver.setRemoteDescription(sender.localDescription!);
  await receiver.setLocalDescription();
  await sender.setRemoteDescription(receiver.localDescription!);

  /** Total sound energy the receiving side has heard so far. */
  async function heardEnergy(): Promise<number> {
    let energy = 0;
    (await receiver.getStats()).forEach((report) => {
      if (report.type === 'inbound-rtp') energy = report.totalAudioEnergy ?? 0;
    });
    return energy;
  }

  return {
    heardEnergy,
    close() {
      sender.close();
      receiver.close();
    },
  };
}

async function run(withCall: boolean) {
  logEl.textContent = '';
  verdictEl.textContent = 'Listening… speak now';
  log(navigator.userAgent);

  const Recognition = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
  if (!Recognition) {
    verdictEl.textContent = 'This browser has no speech recognition.';
    return;
  }

  let stream: MediaStream | undefined;
  let call: Awaited<ReturnType<typeof loopbackCall>> | undefined;
  if (withCall) {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      call = await loopbackCall(stream);
      log('Voice call started');
    } catch (error) {
      verdictEl.textContent = `Could not use the microphone: ${error}`;
      return;
    }
  }

  const heard: string[] = [];
  const errors: string[] = [];
  let listening = true;

  const recognition = new Recognition();
  recognition.lang = langEl.value;
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.onspeechstart = () => log('Speech started');
  recognition.onresult = (event: any) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i][0].transcript.trim();
      heard.push(text);
      log(`Recognised: ${text}`);
    }
  };
  recognition.onerror = (event: any) => {
    errors.push(event.error);
    log(`Recognition error: ${event.error}`);
  };
  recognition.onend = () => {
    if (listening) recognition.start(); // phones stop after a pause
  };

  const energyBefore = (await call?.heardEnergy()) ?? 0;
  recognition.start();

  // Sample halfway and at the end, so a stream that goes silent partway shows up.
  await new Promise((resolve) => setTimeout(resolve, TEST_MS / 2));
  const energyMiddle = (await call?.heardEnergy()) ?? 0;
  await new Promise((resolve) => setTimeout(resolve, TEST_MS / 2));
  const energyAfter = (await call?.heardEnergy()) ?? 0;

  listening = false;
  recognition.stop();
  await new Promise((resolve) => setTimeout(resolve, 1500)); // late results

  const recognitionWorked = heard.length > 0;
  if (!withCall) {
    verdictEl.textContent = recognitionWorked
      ? '✅ Recognition works on its own.'
      : `❌ Nothing recognised. ${errors.join(', ')}`;
  } else {
    const firstHalf = energyMiddle - energyBefore;
    const secondHalf = energyAfter - energyMiddle;
    log(`Call audio energy: first half ${firstHalf.toFixed(5)}, second half ${secondHalf.toFixed(5)}`);
    const callWorked = firstHalf > 0.0001 || secondHalf > 0.0001;
    verdictEl.textContent =
      recognitionWorked && callWorked
        ? '✅ Both work together.'
        : `❌ Recognition ${recognitionWorked ? 'worked' : 'failed'}, call audio ${callWorked ? 'worked' : 'was silent'}.`;
    call!.close();
    stream!.getTracks().forEach((track) => track.stop());
  }
}

function start(withCall: boolean) {
  buttons.forEach((b) => (b.disabled = true));
  run(withCall).finally(() => buttons.forEach((b) => (b.disabled = false)));
}

document.querySelector('#both')!.addEventListener('click', () => start(true));
document.querySelector('#only')!.addEventListener('click', () => start(false));
