"""grade() output capture is per thread: concurrent graders and the runner's progress lines never mix."""
import threading

from ucla.refsol_loader import _capture_stdout


def test_capture_is_per_thread():
    out, n = {}, 8
    ready = threading.Barrier(n + 1)

    def work(i):
        with _capture_stdout() as buf:
            ready.wait()
            for _ in range(300):
                print(f"t{i}")
        out[i] = buf.getvalue()

    threads = [threading.Thread(target=work, args=(i,)) for i in range(n)]
    for t in threads:
        t.start()
    ready.wait()
    for _ in range(300):
        print("runner progress line")  # the main thread prints while every worker is capturing
    for t in threads:
        t.join()
    for i, text in out.items():
        assert text.split() == [f"t{i}"] * 300
