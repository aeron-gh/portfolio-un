<script lang="ts">
  import { onMount } from 'svelte';
  import { realName } from '../system/account.svelte';
  import { COUNTDOWN, dialogText, shownSeconds } from '../system/end-session';
  import { cancelEndSession, confirmEndSession, endSession } from '../system/end-session.svelte';
  import ModalDialog from './ModalDialog.svelte';

  const kind = endSession.kind ?? 'log-out';
  let left = $state(COUNTDOWN);
  const text = $derived(dialogText(kind, realName(), shownSeconds(COUNTDOWN, left)));

  onMount(() => {
    const start = Date.now();
    // At zero the dialog runs its action by itself.
    const t = setInterval(() => {
      left = COUNTDOWN - (Date.now() - start) / 1000;
      if (left <= 0) confirmEndSession();
    }, 1000);
    return () => clearInterval(t);
  });
</script>

<!-- 24em: .end-session-dialog in the compiled Yaru shell CSS. -->
<ModalDialog
  role="alertdialog"
  title={text.title}
  description={text.description}
  width={24}
  buttons={[{ label: 'Cancel', action: cancelEndSession }, { label: text.confirm, action: confirmEndSession }]}
  oncancel={cancelEndSession}
/>
