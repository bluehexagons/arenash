var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, Promise, generator) {
    return new Promise(function (resolve, reject) {
        generator = generator.call(thisArg, _arguments);
        function cast(value) { return value instanceof Promise && value.constructor === Promise ? value : new Promise(function (resolve) { resolve(value); }); }
        function onfulfill(value) { try { step("next", value); } catch (e) { reject(e); } }
        function onreject(value) { try { step("throw", value); } catch (e) { reject(e); } }
        function step(verb, value) {
            var result = generator[verb](value);
            result.done ? resolve(result.value) : cast(result.value).then(onfulfill, onreject);
        }
        step("next", void 0);
    });
};
((global) => {
    'use strict';
    var Error;
    (function (Error) {
        Error[Error["eof"] = 0] = "eof";
        Error[Error["closed"] = 1] = "closed";
        Error[Error["unexpectedEof"] = 2] = "unexpectedEof";
        Error[Error["unexpectedToken"] = 3] = "unexpectedToken";
        Error[Error["unknownError"] = 4] = "unknownError";
        Error[Error["unknownToken"] = 5] = "unknownToken";
    })(Error || (Error = {}));
    global.BashError = Error;
    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    class ReadWriter {
        constructor() {
            this.buf = [];
            this.at = 0;
            this.err = null;
            this.resume = [];
        }
        wait() {
            return new Promise(resolve => {
                if (this.err !== null) {
                    resolve(this.err);
                    return;
                }
                this.resume.push(resolve);
            });
        }
        read() {
            return __awaiter(this, void 0, Promise, function* () {
                if (this.buf.length === 0) {
                    this.err = yield this.wait();
                }
                if (this.err !== null && this.buf.length === 0) {
                    return ['', this.err];
                }
                let s;
                if (this.at > 0) {
                    s = [this.buf.shift().substring(this.at) + this.buf.join(''), null];
                    this.at = 0;
                }
                else {
                    s = [this.buf.join(''), null];
                }
                this.buf.length = 0;
                return s;
            });
        }
        readChar() {
            return __awaiter(this, void 0, Promise, function* () {
                let err;
                while (this.buf.length === 0) {
                    err = yield this.wait();
                    if (err !== null) {
                        break;
                    }
                    while (this.buf.length > 0 && this.buf[0].length === 0) {
                        this.buf.shift();
                        this.at = 0;
                    }
                }
                if (err !== null && this.buf.length === 0) {
                    return ['', err];
                }
                let s = [this.buf[0][this.at], null];
                this.at++;
                if (this.at >= this.buf[0].length) {
                    this.at = 0;
                    this.buf.shift();
                }
                return s;
            });
        }
        peek() {
            return __awaiter(this, void 0, Promise, function* () {
                let err;
                while (this.buf.length === 0) {
                    err = yield this.wait();
                    if (err !== null) {
                        break;
                    }
                    while (this.buf.length > 0 && this.buf[0].length === 0) {
                        this.buf.shift();
                        this.at = 0;
                    }
                }
                if (err !== null && this.buf.length === 0) {
                    return ['', err];
                }
                let s = [this.buf[0][this.at], null];
                return s;
            });
        }
        write(s) {
            if (this.err !== null) {
                return this.err;
            }
            this.buf.push(s);
            while (this.resume.length > 0 && this.buf.length > 0) {
                this.resume.shift()(null);
            }
            return null;
        }
        readSync() {
            let s;
            if (this.at > 0) {
                s = [this.buf.shift().substring(this.at) + this.buf.join(''), this.err];
                this.at = 0;
            }
            else {
                s = [this.buf.join(''), this.err];
            }
            this.buf.length = 0;
            return s;
        }
        close() {
            if (this.err !== null) {
                return this.err;
            }
            while (this.resume.length > 0) {
                this.resume.pop()(Error.eof);
            }
            this.err = Error.eof;
            return null;
        }
        reset() {
            this.err = null;
            this.buf.length = 0;
            while (this.resume.length > 0) {
                this.resume.pop()(Error.eof);
            }
        }
    }
    global.ReadWriter = ReadWriter;
    class Scanner {
        constructor(r) {
            this.reader = r;
        }
        scan(test) {
            return __awaiter(this, void 0, Promise, function* () {
                let s = '';
                let c;
                let err;
                while ([c, err] = yield this.reader.peek(), err === null && test(c)) {
                    [c, err] = yield this.reader.readChar();
                    if (err !== null) {
                        return [s, err];
                    }
                    s += c;
                }
                return [s, err];
            });
        }
        peek() {
            return this.reader.peek();
        }
        read() {
            return this.reader.readChar();
        }
        debug(test = Scanner.test.ident) {
            this.scan(test).then(v => console.log('scanned', '"' + v[0] + '"', v[1] === null ? null : Error[v[1]]));
        }
    }
    Scanner.test = {
        ident: (s) => (s >= 'a' && s <= 'z') ||
            (s >= 'A' && s <= 'Z') ||
            (s >= '0' && s <= '9') ||
            s === '_',
        digit: (s) => s >= '0' && s <= '9',
        letter: (s) => (s >= 'a' && s <= 'z') || (s >= 'A' && s <= 'Z'),
        whitespace: (s) => (s === ' ' || s === '\t' || s === '\v')
    };
    global.Scanner = Scanner;
    var TokenKind;
    (function (TokenKind) {
        TokenKind[TokenKind["whitespace"] = 0] = "whitespace";
        TokenKind[TokenKind["identifier"] = 1] = "identifier";
        TokenKind[TokenKind["lparen"] = 2] = "lparen";
        TokenKind[TokenKind["rparen"] = 3] = "rparen";
        TokenKind[TokenKind["pipe"] = 4] = "pipe";
        TokenKind[TokenKind["pipepipe"] = 5] = "pipepipe";
        TokenKind[TokenKind["amp"] = 6] = "amp";
        TokenKind[TokenKind["ampamp"] = 7] = "ampamp";
        TokenKind[TokenKind["lt"] = 8] = "lt";
        TokenKind[TokenKind["ltlt"] = 9] = "ltlt";
        TokenKind[TokenKind["gt"] = 10] = "gt";
        TokenKind[TokenKind["gtgt"] = 11] = "gtgt";
        TokenKind[TokenKind["hash"] = 12] = "hash";
        TokenKind[TokenKind["dol"] = 13] = "dol";
        TokenKind[TokenKind["lbrace"] = 14] = "lbrace";
        TokenKind[TokenKind["rbrace"] = 15] = "rbrace";
        TokenKind[TokenKind["semicolon"] = 16] = "semicolon";
        TokenKind[TokenKind["unknown"] = 17] = "unknown";
        TokenKind[TokenKind["newline"] = 18] = "newline";
        TokenKind[TokenKind["backslash"] = 19] = "backslash";
        TokenKind[TokenKind["quot"] = 20] = "quot";
        TokenKind[TokenKind["dblquot"] = 21] = "dblquot";
        TokenKind[TokenKind["backtick"] = 22] = "backtick";
        TokenKind[TokenKind["sub"] = 23] = "sub";
        TokenKind[TokenKind["pipeamp"] = 24] = "pipeamp";
    })(TokenKind || (TokenKind = {}));
    let operators = {
        '(': TokenKind.lparen,
        ')': TokenKind.rparen,
        '|': {
            '|': TokenKind.pipe,
            '||': TokenKind.pipepipe,
        },
        '&': {
            '&': TokenKind.amp,
            '&&': TokenKind.ampamp
        },
        '<': {
            '<': TokenKind.lt,
            '<<': TokenKind.ltlt
        },
        '>': {
            '>': TokenKind.gt,
            '>>': TokenKind.gtgt
        },
        ';': TokenKind.newline,
        '\n': TokenKind.newline,
        '\\': TokenKind.backslash,
    };
    let notOperator = (s) => !operators.hasOwnProperty(s);
    let nonOpIdent = (s) => s !== ' ' && s !== '\t' && s !== '\v' && !operators.hasOwnProperty(s);
    class Token {
    }
    class Lexer {
        constructor(s) {
            this.scanner = s;
        }
        debug() {
            return __awaiter(this, void 0, Promise, function* () {
                let t;
                let err;
                let results = [];
                while ([t, err] = yield this.next()) {
                    if (t === null) {
                        results.push({ token: null, value: null, error: Error[err] });
                        if (err !== null) {
                            break;
                        }
                        continue;
                    }
                    results.push({ token: TokenKind[t.kind], value: t.value, error: Error[err] || err });
                    if (err !== null) {
                        break;
                    }
                }
                global.lastResults = results;
                global.console.table(results);
            });
        }
        read() {
            return __awaiter(this, void 0, Promise, function* () {
                let val = [null, null];
                let [c, err] = yield this.scanner.peek();
                if (err !== null) {
                    val[1] = err;
                    return val;
                }
                if (notOperator(c)) {
                    if (Scanner.test.whitespace(c)) {
                        let [s, err] = yield this.scanner.scan(Scanner.test.whitespace);
                        if (err !== null && err !== Error.eof) {
                            val[1] = err;
                            return val;
                        }
                        val[0] = {
                            kind: TokenKind.whitespace,
                            value: s
                        };
                        return val;
                    }
                    let [s, err] = yield this.scanner.scan(nonOpIdent);
                    if (err !== null && err !== Error.eof) {
                        val[1] = err;
                        return val;
                    }
                    val[0] = {
                        kind: TokenKind.identifier,
                        value: s
                    };
                    return val;
                }
                let tok;
                [c, err] = yield this.scanner.read();
                if (err !== null) {
                    val[1] = err;
                    return val;
                }
                if (typeof operators[c] === 'object') {
                    let at = operators[c];
                    let ch;
                    while ([ch, err] = yield this.scanner.peek(), err === null) {
                        if (!at.hasOwnProperty(c + ch)) {
                            tok = at[c];
                            break;
                        }
                        [ch, err] = yield this.scanner.read();
                        if (err !== null) {
                            val[1] = err;
                            return val;
                        }
                        if (typeof at[c + ch] === 'object') {
                            c = c + ch;
                            at = at[c];
                            continue;
                        }
                        c = c + ch;
                        tok = at[c];
                        break;
                    }
                    if (err !== null) {
                        tok = at[c];
                    }
                }
                else {
                    tok = operators[c];
                }
                if (tok === TokenKind.backslash) {
                    [c, err] = yield this.scanner.read();
                    if (err !== null) {
                        val[1] = err === Error.closed || err === Error.eof ? Error.unexpectedEof : err;
                        return val;
                    }
                    if (c === '\n') {
                        tok = TokenKind.backslash;
                    }
                    else {
                        tok = TokenKind.identifier;
                    }
                }
                val[0] = {
                    kind: tok,
                    value: c
                };
                return val;
            });
        }
        next() {
            return __awaiter(this, void 0, Promise, function* () {
                let val = '';
                let kind = null;
                let token = null;
                let error = null;
                while (true) {
                    let [tok, err] = yield this.read();
                    if (err !== null) {
                        error = err;
                        break;
                    }
                    if (tok.kind !== TokenKind.backslash) {
                        val += tok.value;
                        kind = tok.kind;
                    }
                    if (kind === null) {
                        continue;
                    }
                    if (kind === TokenKind.identifier) {
                        let [c, err] = yield this.scanner.peek();
                        if (err !== null) {
                            if (err !== Error.closed && err !== Error.eof) {
                                error = err;
                            }
                            break;
                        }
                        if (c === '\\' || (notOperator(c) && !Scanner.test.whitespace(c))) {
                            continue;
                        }
                        break;
                    }
                    if (kind === TokenKind.whitespace) {
                        let [c, err] = yield this.scanner.peek();
                        if (err !== null) {
                            if (err !== Error.closed && err !== Error.eof) {
                                error = err;
                            }
                            break;
                        }
                        if (c === '\\' || Scanner.test.whitespace(c)) {
                            continue;
                        }
                    }
                    break;
                }
                if (error === null) {
                    token = {
                        kind: kind,
                        value: val
                    };
                }
                return [token, error];
            });
        }
    }
    global.Lexer = Lexer;
    var NodeKind;
    (function (NodeKind) {
        NodeKind[NodeKind["sequence"] = 1] = "sequence";
        NodeKind[NodeKind["join"] = 2] = "join";
        NodeKind[NodeKind["ident"] = 4] = "ident";
    })(NodeKind || (NodeKind = {}));
    class Sequence {
        constructor(parent) {
            this.kind = NodeKind.sequence;
            this.body = [];
            this.parent = parent;
        }
        parse(t) {
            return [this, null];
        }
        last() {
            if (this.body.length === 0) {
                return [null, Error.unexpectedToken];
            }
            return [this.body[this.body.length - 1], null];
        }
        pop() {
            if (this.body.length === 0) {
                return [null, Error.unexpectedToken];
            }
            return [this.body.pop(), null];
        }
        push(ast) {
            this.body.push(ast);
            return null;
        }
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                console.log('Generic Sequence run');
                for (let ast of this.body) {
                    console.log('ran: ', yield ast.run(exec, stdin, stdout, stderr));
                }
                return 0;
            });
        }
    }
    class Join {
        constructor(parent, left, right) {
            this.kind = NodeKind.join;
            this.parent = parent;
            this.left = left;
            this.right = right;
        }
        findScript() {
            let parent = this.parent;
            while (parent !== null && !(parent instanceof Script)) {
                parent = parent.parent;
            }
            return parent;
        }
        parse(t) {
            console.log('Join shouldn\'t be parsing');
            return [this, null];
        }
        pop() {
            if (this.right === null) {
                return [null, Error.unexpectedToken];
            }
            let right = this.right;
            this.right = null;
            return [right, null];
        }
        push(ast) {
            if (this.right !== null) {
                return Error.unexpectedToken;
            }
            this.right = ast;
            return null;
        }
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                console.log('Generic Join run');
                let st1 = yield this.left.run(exec, stdin, stdout, stderr);
                let st2 = yield this.right.run(exec, stdin, stdout, stderr);
                console.log('Join ended:', st1, st2);
                return st1 + st2;
            });
        }
    }
    class Pipe extends Join {
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let rw = new ReadWriter();
                let left = this.left.run(exec, stdin, rw, stderr);
                let right = this.right.run(exec, rw, stdout, stderr);
                let status = yield Promise.race([left, right]);
                rw.close();
                return status;
            });
        }
    }
    class And extends Join {
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let status = yield this.left.run(exec, stdin, stdout, stderr);
                if (status === 0) {
                    status = yield this.right.run(exec, stdin, stdout, stderr);
                }
                return status;
            });
        }
    }
    class Or extends Join {
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let status = yield this.left.run(exec, stdin, stdout, stderr);
                if (status !== 0) {
                    status = yield this.right.run(exec, stdin, stdout, stderr);
                }
                return status;
            });
        }
    }
    class File extends ReadWriter {
        constructor(filename, content, changed) {
            super();
            this.changed = null;
            this.content = '';
            this.filename = filename;
            this.changed = changed;
            if (content) {
                this.content = content;
                super.write(content);
            }
        }
        write(s) {
            let err = super.write(s);
            if (err !== null) {
                return err;
            }
            this.content += s;
            console.log('written', this.content, this.changed);
            this.changed && this.changed(this.content);
            return null;
        }
        clear() {
            if (this.err !== null) {
                return this.err;
            }
            this.content = '';
            this.changed && this.changed(this.content);
            return null;
        }
    }
    global.FileStream = File;
    class Write extends Join {
        constructor(...args) {
            super(...args);
            this.clear = true;
        }
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let fnrw = new ReadWriter();
                let status = yield this.right.run(exec, stdin, fnrw, stderr);
                let rw = new ReadWriter();
                let [s, err] = fnrw.readSync();
                if (err !== null) {
                    return -1;
                }
                let file = this.findScript().getFile(s);
                if (this.clear) {
                    err = file.clear();
                    if (err !== null) {
                        return -2;
                    }
                }
                status = yield this.left.run(exec, stdin, file, stderr);
                err = file.close();
                return status !== 0 ? status : (err === null ? 0 : 1);
            });
        }
    }
    class Append extends Write {
        constructor(...args) {
            super(...args);
            this.clear = false;
        }
    }
    let joinTokens = {
        [TokenKind.gt]: Write,
        [TokenKind.gtgt]: Append,
        [TokenKind.pipe]: Pipe,
        [TokenKind.pipepipe]: Or,
        [TokenKind.ampamp]: And
    };
    let joinFile = {
        [TokenKind.gt]: true,
        [TokenKind.gtgt]: true
    };
    class Command extends Sequence {
        constructor(...args) {
            super(...args);
            this.joined = false;
            this.paren = false;
        }
        parse(t) {
            let command;
            let join;
            let parent;
            switch (t.kind) {
                case TokenKind.newline:
                    parent = this.parent;
                    while (parent !== null && !(parent instanceof Script)) {
                        parent = parent.parent;
                    }
                    if (parent === null) {
                        return [null, Error.unknownError];
                    }
                    return [parent, null];
                case TokenKind.identifier:
                    if (this.joined) {
                        return [null, Error.unexpectedToken];
                    }
                    this.body.push(new Ident(this, t.value));
                    return [this, null];
                case TokenKind.lparen:
                    if (this.body.length !== 0) {
                        return [null, Error.unexpectedToken];
                    }
                    command = new ParenCommand(this);
                    this.push(command);
                    let cmd = new Command(command);
                    command.push(cmd);
                    return [cmd, null];
                case TokenKind.rparen:
                    parent = this.parent;
                    while (parent !== null && !((parent instanceof Command) && parent.paren)) {
                        parent = parent.parent;
                    }
                    if (parent === null) {
                        return [null, Error.unexpectedToken];
                    }
                    parent.joined = true;
                    return [parent, null];
                case TokenKind.whitespace:
                    return [this, null];
            }
            if (!this.joined && this.body.length === 0) {
                return [null, Error.unexpectedToken];
            }
            if (joinTokens.hasOwnProperty(t.kind)) {
                let [_, err] = this.parent.pop();
                if (err !== null) {
                    return [null, err];
                }
                command = (joinFile.hasOwnProperty(t.kind) ? new NotCommand(this) : new Command(this));
                join = new joinTokens[t.kind](this.parent, this, command);
                this.parent.push(join);
                return [command, null];
            }
            return [this, Error.unknownToken];
        }
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let rw = new ReadWriter();
                let status;
                let first = true;
                for (let ast of this.body) {
                    if (!first) {
                        rw.write(' ');
                    }
                    else {
                        first = false;
                    }
                    status = yield ast.run(exec, stdin, rw, stderr);
                }
                let [cmd, err] = rw.readSync();
                if (cmd !== '' || err !== null) {
                    console.log('Command resolved:', cmd, err ? Error[err] : '');
                    let promise = exec(cmd, stdin, stdout, stderr);
                    promise.then((v) => console.log('finished in exec', v));
                    promise.catch((v) => console.log('caught in exec', v));
                    status = yield promise;
                    console.log('done awaiting in bashast', promise, status);
                    return status;
                }
                return status;
            });
        }
    }
    class NotCommand extends Command {
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let rw = new ReadWriter();
                let status;
                let first = true;
                for (let ast of this.body) {
                    if (!first) {
                        stdout.write(' ');
                    }
                    else {
                        first = false;
                    }
                    status = yield ast.run(exec, stdin, stdout, stderr);
                }
                return status;
            });
        }
    }
    class ParenCommand extends NotCommand {
        constructor(parent) {
            super(parent);
            this.paren = true;
        }
    }
    class Script extends Command {
        constructor() {
            super(null);
            this.getFile = (filename) => { return new File(filename); };
        }
        parse(t) {
            if (t.kind === TokenKind.whitespace) {
                return [this, null];
            }
            let command = new Command(this);
            this.body.push(command);
            let err;
            [command, err] = command.parse(t);
            return [command, err];
        }
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                console.log('Script run');
                for (let ast of this.body) {
                    console.log('ran from script: ', yield ast.run(exec, stdin, stdout, stderr));
                }
                return 0;
            });
        }
    }
    global.Script = Script;
    class Ident {
        constructor(parent, text) {
            this.kind = NodeKind.ident;
            this.parent = parent;
            this.text = text;
        }
        parse(t) {
            return [this, Error.unknownError];
        }
        pop() {
            return [null, Error.unknownError];
        }
        push(ast) {
            if (ast.kind === NodeKind.ident) {
                this.text = ast.text;
                return null;
            }
            return Error.unknownError;
        }
        run(exec, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                stdout.write(this.text);
                return 0;
            });
        }
    }
    class Parser {
        constructor(l) {
            this.lexer = l;
        }
        parse() {
            return __awaiter(this, void 0, Promise, function* () {
                let script = new Script();
                let ctx = script;
                let last = null;
                let tok = null;
                let err = null;
                while (err === null) {
                    [tok, err] = yield this.lexer.next();
                    if (err !== null) {
                        break;
                    }
                    [ctx, err] = yield ctx.parse(tok);
                }
                return [script, err];
            });
        }
        static Parse(input) {
            return __awaiter(this, void 0, Promise, function* () {
                let s = new Scanner(input);
                let l = new Lexer(s);
                let p = new Parser(l);
                return p.parse();
            });
        }
        static ParseString(input) {
            return __awaiter(this, void 0, Promise, function* () {
                let r = new ReadWriter();
                r.write(input);
                r.close();
                let s = new Scanner(r);
                let l = new Lexer(s);
                let p = new Parser(l);
                return p.parse();
            });
        }
        static debug(input) {
            return __awaiter(this, void 0, Promise, function* () {
                let [s, err] = yield this.ParseString(input);
                console.log(s, Error[err]);
                s.run((command, stdin, stdout, stderr) => __awaiter(this, void 0, Promise, function* () { console.log('executed:', command); return 0; }), null, null, null);
            });
        }
    }
    global.Parser = Parser;
})(window);
//# sourceMappingURL=bash.js.map