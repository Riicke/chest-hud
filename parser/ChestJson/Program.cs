using System.Text.Json;
using System.Text.Json.Serialization;
using ChestTracker;

// ChestJson <replay-file>
// Reads one Fortnite .replay and prints, as a single JSON line on stdout:
//   {"status":"ok","match":{ ...full MatchRecord, every chest with its timeSeconds... }}
//   {"status":"live"}        -> still being recorded (match in progress)
//   {"status":"incomplete"}  -> recording was cut, key never written, nothing to read
//   {"status":"skipped"}     -> read fine but not a Battle Royale match
//   {"status":"error","error":"..."} -> could not be parsed (maybe not finished writing yet)
//
// This is a thin wrapper around the proven ChestTracker.Engine parser; the Python HUD calls it
// once per replay and keeps its own history, so nothing here touches the real app's data.

var options = new JsonSerializerOptions
{
    PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
};

static void Emit(object o, JsonSerializerOptions opt) => Console.WriteLine(JsonSerializer.Serialize(o, opt));

if (args.Length < 1)
{
    Console.Error.WriteLine("usage: ChestJson [--status] <replay-file>");
    return 2;
}

// --status: leitura barata so' do cabecalho (o replay ja' acabou?), sem analisar.
if (args[0] == "--status")
{
    var fp = args.Length > 1 ? args[1] : "";
    if (!File.Exists(fp))
    {
        Emit(new { status = "error", error = "file not found" }, options);
        return 0;
    }
    var state = ReplayHeader.IsLive(fp);
    var status = state == true ? (ReplayHeader.KeyMissing(fp) ? "incomplete" : "live")
               : state == false ? "ready" : "unknown";
    Emit(new { status }, options);
    return 0;
}

var path = args[0];
if (!File.Exists(path))
{
    Emit(new { status = "error", error = "file not found" }, options);
    return 0;
}

try
{
    var live = ReplayHeader.IsLive(path);
    if (live == true)
    {
        // Still recording, or key not written yet: the match is not over.
        Emit(new { status = ReplayHeader.KeyMissing(path) ? "incomplete" : "live" }, options);
        return 0;
    }

    var match = Tracker.Analyze(path, TimeSpan.FromMinutes(3));
    if (!match.IsBattleRoyale)
    {
        Emit(new { status = "skipped" }, options);
        return 0;
    }

    Emit(new { status = "ok", match }, options);
    return 0;
}
catch (Exception e)
{
    var message = (e as AggregateException)?.InnerException?.Message ?? e.Message;
    Emit(new { status = "error", error = message }, options);
    return 0;
}
