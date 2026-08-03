[00:00] So, today I'm going to be talking about
[00:01] constructive data modeling, um but first
[00:03] just a couple of words about me. My
[00:05] reputation does precede me. I think if
[00:08] there's any particular thing that I'm
[00:10] most well known for, you probably
[00:11] encountered this blog post. Um if I had
[00:13] known at the time that it was going to
[00:15] be as popular as it was, I might not
[00:16] have chosen to write all of the examples
[00:19] in Haskell.
[00:20] >> [laughter]
[00:22] >> But I was mostly writing it for my
[00:24] co-workers at the time and until just a
[00:26] couple years ago I was actually um
[00:28] writing Haskell professionally, in fact
[00:29] working on the Haskell compiler
[00:30] professionally. Um but that's no longer
[00:32] true. I decided that I got tired of that
[00:35] and now I write product software. I'm
[00:37] writing Scala at a company called August
[00:39] Health. We build software used by
[00:41] caregivers at senior living facilities,
[00:44] assisted living facilities.
[00:46] And in particular I work on the
[00:47] medications team and I'm not going to go
[00:50] into too much detail about it because
[00:51] it's very complicated, but I will just
[00:53] say that it is very important that
[00:55] software
[00:56] uh that our software works because if it
[00:57] doesn't then somebody might not get
[00:58] their meds and that is very very bad.
[01:00] So, we care a lot about our software
[01:02] working and of course we use lots of
[01:04] different techniques for doing that
[01:06] including testing.
[01:07] Um but the one that I want to talk about
[01:09] today is static typing. Static typing is
[01:11] something that has been near and dear to
[01:13] my heart for a long time and when I
[01:16] started programming I kind of feel like
[01:17] we were actually in something of a
[01:20] static typing dark age where the main
[01:22] languages, statically typed languages
[01:23] that people were likely to be familiar
[01:24] with, were Java and C++. And Java is of
[01:28] course an infamously conservative
[01:29] language, very very um restrictive and
[01:32] very object-oriented. And so I think a
[01:33] lot of people at the time kind of had
[01:35] this impression that static typing and
[01:36] object orientation were sort of
[01:37] fundamentally connected um with all the
[01:39] pros and cons that come with that. And
[01:41] C++ on the other hand is very complex,
[01:43] but it's also not really about safety.
[01:45] Um it comes from kind of this different
[01:47] heritage where types are mostly used to
[01:49] determine what the size and
[01:50] representation of values are and calling
[01:51] conventions and things like that. So, I
[01:54] think a lot of people in this era had
[01:55] this impression that static typing was
[01:56] this kind of old thing that we didn't
[01:58] need anymore, didn't provide very much
[02:00] value. And it's no surprise that when I
[02:03] started programming professionally, a
[02:04] lot of people were very excited about
[02:06] dynamically typed languages, JavaScript,
[02:08] Ruby.
[02:09] Um but I'm happy to say that I think in
[02:11] the time since then we've kind of gone
[02:13] through this static typing renaissance.
[02:15] And I think this is probably best
[02:16] exemplified by the languages Rust and
[02:18] TypeScript. And Rust, of course, has a
[02:20] very, very strong focus on safety, but
[02:23] they also uh introduced, I think, a lot
[02:25] of programmers to a collection of type
[02:26] system features that were in other
[02:28] languages, but um not maybe languages
[02:30] that had seen much mainstream use, and
[02:32] that's really, really nice. And
[02:33] TypeScript, as well, has a number of
[02:35] features that I think probably most
[02:37] programmers that have used TypeScript
[02:39] had not encountered before and maybe
[02:40] haven't encountered anywhere else. And
[02:42] so, with these two things together,
[02:44] static typing became cool again. And so,
[02:46] you would think that given that I like
[02:48] static typing so much, I would be very
[02:49] happy with the status quo. I would say,
[02:51] "Ah, everything's wonderful, and now we
[02:52] can just write
[02:54] safe programs using the type system."
[02:56] But that's not really true. I actually
[02:57] find this situation pretty unpleasant.
[03:00] Um and the reason for that is that
[03:01] there's been such an extreme increase so
[03:03] rapidly in type system complexity that
[03:05] in my experience, most programmers, say
[03:07] working with TypeScript, don't actually
[03:09] understand the way the type system
[03:10] works. Um they essentially treat the
[03:12] type checker as a black box, and this
[03:14] results in a lot of frustration, and
[03:16] you'll sometimes hear people talking
[03:17] about fighting with the type checker.
[03:19] Raise your hand if you ever find
[03:20] yourself fighting with the type checker.
[03:23] It's a decent number of people. Um and
[03:25] so, when you find yourself in that
[03:26] situation and you don't understand what
[03:28] the whole type system is, how it works,
[03:30] then you might think, "Well, maybe I
[03:31] need some fancy, elaborate type system
[03:33] feature." And of course, there's an
[03:34] ever-growing set of type system
[03:36] features, and so it's very easy to
[03:38] think, "Well, this is just the way it
[03:40] is. This is the way that type systems
[03:41] are, and you just need to, you know,
[03:43] play type Tetris um for hours at a time,
[03:46] or maybe ask an AI to come up with some
[03:48] solution." And this is a little
[03:50] surprising because we went from, you
[03:51] know, Java, this very very conservative
[03:54] uh language to TypeScript. What exactly
[03:56] changed that made programmers suddenly
[03:58] willing to accept the burden of all of
[03:59] this complexity? I think the answer is,
[04:01] well, they they didn't really. Um
[04:03] TypeScript was originally intended to be
[04:05] just typed JavaScript. So, lots of
[04:07] people had existing JavaScript code
[04:08] bases, and so they wanted to have types.
[04:11] Uh
[04:12] they wanted to add types to it. And the
[04:14] problem with doing this is that the type
[04:16] system necessarily had to be a lot more
[04:18] complicated because it had to support
[04:20] dynamically typed idioms, like doing
[04:21] something like this, branching on the
[04:22] result of a type of check. And as a
[04:25] result, the type system is much more
[04:27] complex. Like, if a language was
[04:28] designed to be static statically typed
[04:29] from the ground up, it would usually
[04:31] have some kind of more fit-for-purpose
[04:33] feature.
[04:35] Um but sort of the the idea is that,
[04:37] well, programmers already have a mental
[04:39] model of the dynamic semantics. And when
[04:40] I say dynamic semantics, what I mean is
[04:42] sort of what the program does at
[04:43] runtime, what things evaluate to.
[04:45] And the idea is that if the type checker
[04:48] does its job well, then you can just
[04:49] kind of think about, well, okay, in the
[04:52] body of this if, then X is a string, and
[04:54] so the type checker should somehow
[04:55] magically be able to figure out that
[04:58] that is the case. But, of course, this
[05:00] doesn't always happen. And because the
[05:02] type system is complex, and it's just
[05:04] trying to uh not, you know, be invisible
[05:07] to the programmer, then when it is
[05:08] visible, often programmers don't really
[05:10] know what to do. And this makes me
[05:11] really sad because we've sort of had
[05:13] this, again,
[05:15] timeline where we've jumped from one end
[05:17] of the type system complexity spectrum
[05:19] to the other one, where both of them
[05:21] Java is frustrating because it's too
[05:22] limiting, TypeScript is frustrating
[05:24] because it's too complex, people don't
[05:25] necessarily understand exactly what's
[05:27] going on.
[05:28] And this might lead you to believe that
[05:30] the next step here is that I'm going to
[05:31] say that there's some mythical
[05:33] in-between sweet spot where all the
[05:35] problems go away.
[05:36] And I don't think that's entirely
[05:37] untrue, but that's not really what this
[05:39] talk is about.
[05:40] So, personally, I don't ever feel like
[05:43] writing a type checker. Oops, bumped in
[05:45] in mic. Um
[05:47] I write statically typed code all the
[05:48] time every day, and I feel very equipped
[05:51] to utilize it to capture any number of
[05:53] invariants that I come across.
[05:55] And
[05:56] in spite of this, I'm actually using
[05:58] substantially less sophisticated type
[06:00] system machinery than I think a lot of
[06:01] programmers are using on a daily basis.
[06:03] Um but the most amazing thing is that I
[06:05] think that this is possible to do in
[06:07] just about any language that people are
[06:08] currently using that supports static
[06:10] types. Maybe not literally all of them,
[06:12] but certainly a lot of them. So, let's
[06:13] make that a little more precise. The
[06:15] main ingredients for the techniques that
[06:18] uh I'm going to be talking about in this
[06:19] talk require some form of product types,
[06:21] that is, types where you can just kind
[06:23] of combine things together. So, tuples,
[06:24] structs, records, any of those. Some
[06:26] form of sum types, so things where you
[06:27] have different variants. So, algebraic
[06:29] data types, Rust calls those enums,
[06:31] TypeScript unions, sealed interfaces in
[06:33] Scala. And you need some ability to uh
[06:37] do exhaustive case analysis, pattern
[06:38] matching on those different variants of
[06:41] these types such that the compiler will
[06:42] tell you when there are some that are
[06:44] not covered. And that's it. If you have
[06:46] a language that supports all these
[06:47] things, then all it takes to reap all
[06:50] these benefits is a shift in
[06:51] perspective. So, let's talk about what
[06:53] that shift in perspective
[06:53] [clears throat] is.
[06:55] And let's start from the philosophical.
[06:56] What are types? I think a lot of people,
[06:59] um when presented with this question,
[07:01] come up with the answer that types are
[07:02] restrictions. And this is a very natural
[07:03] way of thinking about things, especially
[07:05] in a language like TypeScript. We sort
[07:06] of have this universe of all these
[07:07] values that exist in JavaScript, and we
[07:10] can give a name to the whole universe.
[07:12] In TypeScript, they call that unknown.
[07:13] And then we can draw little bubbles um
[07:16] and give sort of names to these subsets,
[07:18] and some of the subsets can even have
[07:19] smaller subsets within them. And so, the
[07:22] types basically rule out the things that
[07:24] we don't want. They restrict the set of
[07:26] all possible values. And so, this seems
[07:28] like a very obvious way to think about
[07:30] things in TypeScript. But if you really
[07:32] think about it, other languages don't
[07:33] work this way. Like, if we look at, say,
[07:35] a class definition or a record
[07:36] definition in Java. If you don't like
[07:38] Java, that's okay. I have some worse
[07:39] syntaxes here.
[07:41] Um and the point is that for all of
[07:43] these different constructs, we're not
[07:45] just defining a new type called points.
[07:47] We're actually introducing a new class
[07:48] of value at runtime, which is this point
[07:50] structure, right? This point class. And
[07:52] so we we can actually extend the set of
[07:54] possible values. So we're not really
[07:56] just restricting down, we're not ruling
[07:58] out some negative space, we're actually
[08:00] kind of defining some new positive
[08:02] space, we're building things up from
[08:04] nothing. And this is the first key idea
[08:06] of this talk. Um,
[08:08] it's very useful in a lot of situations
[08:10] to think about the positive space rather
[08:12] than the negative space. So, to give a
[08:14] really simple example, suppose that we
[08:15] want to define a natural number type.
[08:18] Um, if we have a language that maybe
[08:19] doesn't have unsigned integers, we might
[08:21] naturally think, well, an int can be
[08:23] used to represent natural numbers, but
[08:24] if we only want to represent the, you
[08:27] know, the counting numbers, numbers
[08:28] greater than or equal to zero, then we
[08:30] might think, well, okay, we need to have
[08:31] some type system feature to restrict the
[08:34] set of potential values. But the problem
[08:36] is that this is really hard to implement
[08:38] in type systems. There are some
[08:40] languages that support things like this,
[08:41] they're usually called something like
[08:42] refinement types, um, but it makes type
[08:45] inference really complicated, it makes
[08:46] type checking uh, fairly complicated,
[08:48] and so a lot of languages don't provide
[08:50] this.
[08:51] And in general, it's very, very hard to
[08:52] do, um, impossible to do. So, instead,
[08:55] if we could just start from an unsigned
[08:57] integer type which only includes the
[08:59] numbers that we care about, then it's
[09:00] very easy to go from that to a signed
[09:02] integer type. Now, of course, you
[09:03] wouldn't actually do this because we use
[09:05] two's complement signed integers. But
[09:07] the point that I'm making here is just
[09:08] that it tends to be easier to add things
[09:11] than to subtract them. Uh, as long as we
[09:14] can just define the positive space that
[09:15] only includes the values that we want,
[09:18] then it's much easier to encode things
[09:19] into the type system. So let's give a
[09:21] few more examples of that. So, suppose
[09:23] that you have some list type in your
[09:25] library, and suppose that you want to
[09:27] define a non-empty list type. Again, if
[09:30] you're thinking about things in just
[09:32] kind of this type says restrictions way,
[09:33] then you might say, well, I want to have
[09:34] a list, but I want to restrict it so
[09:36] that the length is greater than zero,
[09:38] but again, that's very hard to actually
[09:40] implement. So, instead, let's try and
[09:43] think about what the positive space is.
[09:44] We can say, well, a non-empty list
[09:46] always has one element, and then it also
[09:48] has zero or more additional elements.
[09:50] So, given that this is just a
[09:51] combination of two things, we can just
[09:53] represent that directly as a tuple
[09:55] between one element and then zero or
[09:56] more elements. We don't need any complex
[09:58] type system features. We don't need some
[10:00] fancy way, you know, TypeScript has some
[10:02] fit for purpose feature for this, but
[10:04] it's not actually necessary. Even if you
[10:05] don't have something like that, then
[10:07] this works just fine. And if you say you
[10:10] wanted to find a list with an even
[10:11] number of elements, we can do the same
[10:12] thing. We can say, well, in an even
[10:14] list, elements always come in pairs,
[10:16] right? Each time you add a new element,
[10:18] you have actually have to add two
[10:19] elements. So, we can just represent this
[10:20] as a list of pairs. Now, some people
[10:23] look at this and they say, well, this is
[10:24] sort of cheating, isn't it? Like, this
[10:26] is not actually
[10:27] a a list with an even number of
[10:28] elements, it's just a list of pairs. If
[10:29] I were to call first on my even list
[10:32] here, then I wouldn't get the first
[10:33] element, I would actually get the first
[10:35] two elements. And that's true, and you
[10:36] could wrap this up in some interface
[10:38] that
[10:39] you know, redefines all the list
[10:40] methods, but that would be a lot of
[10:42] work, and maybe it's not always
[10:44] worthwhile.
[10:45] The point that I'm making here is just
[10:46] that, in general, if you can decouple
[10:49] your representation from the
[10:50] interpretation of that data, then you
[10:52] get a lot of flexibility, and you can do
[10:53] model a lot of things that maybe you
[10:55] would think that you needed a more
[10:57] complex type system to support. So,
[10:59] sometimes, especially in a language like
[11:01] TypeScript, that kind of doesn't have
[11:03] very many different types, like, usually
[11:05] you're just kind of using the same set
[11:06] of arrays, objects for everything, then
[11:10] people will think, well, okay,
[11:12] I have this idea in my head of what my
[11:13] data is, so it has to have that
[11:14] particular type. But of course, this is
[11:16] not really true. Really, your data is
[11:18] just some sequence of zero or more
[11:19] elements, and you could represent that
[11:21] as an array. In many cases, it might
[11:23] even be possible to represent it as a
[11:24] set or a bag.
[11:26] But, similarly, if you think about,
[11:28] well, my data is just a sequence of one
[11:29] or more elements, then this
[11:30] representation is very natural.
[11:32] And so, it's very important to get away,
[11:35] I think, from this idea that there is
[11:36] some privileged, correct, ideal
[11:38] representation of your data, and
[11:41] instead, free your mind, and be willing
[11:43] to come up with some other
[11:44] representation. So, let me give a
[11:46] slightly more complex example.
[11:48] So, suppose that you have some user
[11:50] structure, and uh
[11:53] a user can have an email or a phone or
[11:55] both, but at least one must be set. And
[11:58] so, if you're imagining, well, this is
[12:00] just like the structure of my user
[12:02] class, maybe it comes from my database.
[12:03] I have two columns, and this is just
[12:05] generated,
[12:06] then in this case, it's hard to enforce
[12:08] this in the type system. You might say,
[12:10] well, maybe I need some fancy dependent
[12:12] typing thing where I can say, well, the
[12:14] type of the phone number depends on the
[12:15] value of email. And again, it's very
[12:18] easy to get kind of lost down this kind
[12:20] of rabbit hole and start thinking, well,
[12:22] you know, in order to restrict my data,
[12:23] I just need fancier and fancier
[12:24] features. But of course, this is not
[12:26] really necessary if you're willing to
[12:27] just introduce some additional types,
[12:29] some enumeration that defines exactly
[12:32] which possible states there are. That's
[12:35] not too bad.
[12:36] Um I don't know why this sometimes
[12:38] happens where the text disappears. Um
[12:41] don't worry about that.
[12:42] >> [laughter]
[12:43] >> Uh
[12:44] Um but in this particular case, we don't
[12:46] need that comment anymore. It's just
[12:47] enforced in the type system. And if this
[12:49] is a lot of boilerplate, then obviously
[12:52] you could introduce some abstraction to
[12:53] say I have one value, some other value,
[12:56] or both. Um Haskell calls this type
[12:58] these, which I always felt like is not a
[13:00] very useful name. Scala calls it Scala
[13:02] Cats calls it IOR, inclusive or. But I
[13:04] actually often like just keeping things
[13:06] simple and having just some
[13:08] fit-for-purpose type. And that's because
[13:09] then if this type changes in the future,
[13:11] and now all of a sudden we need to
[13:12] introduce some new field that says,
[13:14] well, maybe this is a system user, uh
[13:16] which doesn't have an email address or a
[13:18] phone number at all, then we would
[13:20] introduce some optionality here, and
[13:22] then again, we're back to the comment
[13:23] situation. But again, we can just
[13:25] instead update this type and say, well,
[13:27] there's some fourth case.
[13:29] Um, so in general, if you're willing to
[13:32] really think through this and just think
[13:33] about like how could I actually model
[13:34] this in such a way using these tools
[13:37] that I'm only going to include the
[13:38] values I want, it is possible to express
[13:40] a lot of different things.
[13:42] Sometimes though, it can actually be
[13:43] pretty tricky. So it's definitely not
[13:45] always obvious or always free. So for
[13:48] example, suppose that we have some time
[13:50] range type where it has a start time and
[13:53] an end time and we want to have some
[13:55] invariant that says that the start time
[13:56] is always less than or equal to the end
[13:58] time. So we don't have ever have
[13:59] negative time ranges.
[14:01] How could we in theory represent this
[14:04] without some fancy type system feature
[14:05] that lets us express these restrictions?
[14:07] How could we represent this
[14:08] constructively?
[14:09] Um, where we're only defining the
[14:10] positive space. Anyone have any have any
[14:12] ideas?
[14:13] >> Have a duration.
[14:14] >> That's right. So we could instead
[14:15] introduce Oh, I've lost focus on
[14:19] my slide somehow.
[14:20] That's not good.
[14:23] There you go.
[14:24] We can have a start time and a duration
[14:26] offset. So it's not always like the most
[14:28] obvious mechanical transformation, but
[14:30] it is often possible to do and that's
[14:31] not always true. Sometimes maybe it's
[14:33] not worth it. It's not possible and you
[14:34] can just introduce some abstract type,
[14:36] but in many cases it is. But of course
[14:39] there's often many different
[14:40] representations to pick. So I think
[14:42] another question I sometimes get is how
[14:44] do I know which one I should choose?
[14:47] And from my point of view, this question
[14:49] can be answered by really considering
[14:50] like what is the type system actually
[14:52] for? At least from a correctness point
[14:54] of view. Obviously, there's lots of
[14:55] different uses for the type system,
[14:57] things like tooling, auto complete,
[14:59] performance optimizations.
[15:01] Um, but I find that when I ask this
[15:03] question, I actually get a lot of
[15:04] different answers. Uh, sort of people
[15:06] who don't really like static typing very
[15:07] much answer things like well, you know,
[15:08] it prevents you from adding one and a
[15:10] string. Um, and I mean that's true. Uh,
[15:13] you know, in some situations that's
[15:14] actually kind of useful, but I think if
[15:16] the type system were only doing that, it
[15:17] probably wouldn't be worth all the
[15:18] ceremony. Um, people that that really
[15:20] into static typing, they say oh, you
[15:21] know, it's about formally proving my
[15:23] program correct." And let me tell you,
[15:24] if you were formally proving your
[15:25] program correct, you would know. Um, you
[15:28] are probably not doing that.
[15:32] >> [laughter]
[15:36] >> In the object-oriented days, you often
[15:37] had people who liked to be taxonomists,
[15:40] where they would go around in their
[15:41] product domain and find all these
[15:42] different nouns, and they would come up
[15:43] with a class for each and every one of
[15:44] them. And don't get me wrong, domain
[15:46] modeling is a very useful skill, but to
[15:48] be honest, it can be done in a dynamic
[15:50] type language. There's not really any
[15:51] need for static typing, although it can
[15:53] be helpful.
[15:54] Um, so I think the most common answer I
[15:56] get these days, especially from sort of
[15:57] TypeScript programmers, is, "Well, the
[15:59] ideal is just to write the right type of
[16:01] my data, right? I want to have the
[16:03] maximally precise specification, and the
[16:05] more fancy the type system gets, then
[16:07] the more precise I can make my types,
[16:09] and that's good." Um, but I'm actually
[16:12] not sure that it's good. And in fact, I
[16:15] think the answer that I give is really
[16:16] much simpler than this, which is just
[16:18] that the type system keeps track of the
[16:19] different cases that you have to handle
[16:21] in your code. So, let me give an example
[16:23] that illustrates this. So, suppose that
[16:24] you have some user type enumeration,
[16:26] where we just have standard users, admin
[16:28] users, and system users. Then we have
[16:30] some producers somewhere in our code
[16:31] that are actually sort of using these
[16:33] different types. We're creating users
[16:34] with these different uh types of
[16:36] privileges. And then somewhere later in
[16:38] the code, we have some authorization
[16:40] function. And the key point here is that
[16:41] these two things can be really far
[16:43] apart, right? There could be some
[16:45] complex, twisty sequence of calls, could
[16:48] even end up in a database, and then we
[16:49] read back out of the database. Um, these
[16:51] two things are not close together in the
[16:52] code, but if we were to still, you know,
[16:55] need some new type of user, maybe we add
[16:57] a new type of API user or something like
[16:59] that, then our type system, as long as
[17:01] it has the ability to support like
[17:03] ensuring that our um pattern matches are
[17:05] exhaustive, then it will tell us
[17:07] immediately uh when we add that usage,
[17:10] that producer somewhere, it will tell us
[17:11] all the consumers that we have to
[17:12] update. So, from that point of view, a
[17:14] type system is really this sort of
[17:16] obligation propagation machine where you
[17:19] are just each type definition sort of
[17:22] relates the places where you produce
[17:25] values and the places you consume values
[17:27] and it is those use sites specifically
[17:29] that inform what the applica-
[17:30] obligations ought to be. And this is I
[17:32] think where a lot of people seem to get
[17:33] tripped up. So, let me use a somewhat
[17:36] more realistic, a somewhat more concrete
[17:37] example.
[17:39] Um at work recently we've been dealing
[17:41] with sort of uh counting of inventory of
[17:44] medications. So, ensuring that say
[17:46] narcotic drugs are not being stolen from
[17:48] these communities and so we keep track
[17:50] of an inventory log, which here is just
[17:52] represented as a list of inventory log
[17:54] entries. And each one of those has some
[17:55] change. So, you know, received 20 pills,
[17:57] administered one. And so, maybe we want
[17:59] to get the total number and so we're
[18:00] just going to sum them all up. Now,
[18:03] it turns out that in our particular
[18:05] implementation we never actually have an
[18:07] empty list of inventory log entries. If
[18:09] we have any inventory log at all, we are
[18:11] going to have at least one entry. So, we
[18:12] could, in theory, make things more
[18:15] complicated and use a more precise type
[18:16] and say that this is actually a
[18:17] non-empty list. But, the list type is
[18:19] used everywhere and it's really
[18:21] convenient. And so, given that a sum in
[18:23] this case is just going to actually
[18:27] return zero in the situation where
[18:30] the list is empty, it's really no big
[18:31] deal and we can just um use the plain
[18:34] old standard list type. But, in a
[18:36] different situation, suppose that we
[18:37] have some other function where we just
[18:39] want to get the most recent entry and we
[18:41] want to get from the most recent entry
[18:43] the most recent time stamp. Then in this
[18:45] case, if we were to use just an ordinary
[18:47] list, then we wouldn't really have any
[18:48] way to handle the case where the list is
[18:50] empty and in that case maybe we would
[18:52] insert some panic that just raises an
[18:54] error and says, "Well, that should never
[18:55] happen because the invariants say that
[18:56] it should never happen." But, the
[18:58] problem is that as soon as you do this,
[18:59] as soon as you introduce these kinds of
[19:01] error conditions, then that is something
[19:02] that your type system cannot guarantee
[19:04] will not happen and so it could, in
[19:06] theory, happen in the future. So, in
[19:08] this situation, maybe it's worth it to
[19:10] strengthen that type to a non-empty
[19:11] list. But, the point is that's only
[19:13] useful here because we're actually using
[19:15] this operation that otherwise could
[19:16] fail. And there is no need to strengthen
[19:18] the types. There's no need to make them
[19:19] any more precise than they need to be
[19:21] except when you have these situations
[19:24] where otherwise
[19:25] there could be an error raised at
[19:26] runtime. So, this is actually the third
[19:28] key idea, which is generally pick the
[19:30] easiest representation, the simplest
[19:32] representation that allows ruling out
[19:34] these cases where things just shouldn't
[19:36] happen.
[19:38] Um another way of putting this is that
[19:40] it's useful to write total functions.
[19:43] This is something that in functional
[19:45] programming we think is very lovely, and
[19:47] it's true that in functional programming
[19:48] languages more say standard library
[19:50] functions tend to be total. That is to
[19:52] say, they return a value for each
[19:55] potential input. Um they don't just
[19:56] raise an exception. They don't just
[19:58] throw. Uh and following this principle
[20:00] allows you to get a lot more value out
[20:02] of your type system. Now, one additional
[20:04] example that I kind of want to walk
[20:06] through here is option types.
[20:09] So, um option types are really great,
[20:11] and even in TypeScript you can kind of
[20:13] have option types. They don't really use
[20:15] option types in the traditional sense
[20:16] usually, but the point is that there's
[20:18] just some way in the type system of
[20:19] tracking optionality. And I think a
[20:22] question that I'm not sure very many
[20:24] people I know
[20:26] have a compelling answer to is which is
[20:29] more restrictive, just some value T or
[20:31] option of T?
[20:33] What do you think? Show of hands.
[20:35] How many people think that it's T is
[20:37] more restrictive?
[20:39] How many people think that it's option T
[20:41] that's more restrictive?
[20:44] Much smaller number. And I mean, this is
[20:45] kind of a trick question. Like, in some
[20:46] sense certainly the set of potential
[20:48] values, the positive space of option T
[20:50] is larger, but really it depends on how
[20:53] we actually go about using these values.
[20:56] So, for example, suppose that we have
[20:57] some function and we're going to use
[20:59] this function to notify when some
[21:01] failure happens in the system. So, this
[21:03] is going to take an option user and it's
[21:05] going to be very easy and convenient.
[21:07] And this is great because then when
[21:09] we're implementing some function where
[21:10] maybe we don't have a user on hand.
[21:12] Maybe we have some unauthenticated
[21:13] endpoint, then we can just pass in none.
[21:16] And so this seems like we're being very
[21:18] generous and not particularly
[21:19] restrictive. But of course,
[21:21] um the problem is that then when we go
[21:22] to implement some the the function that
[21:24] actually notifies some user about the
[21:26] failure, when the case is none, then we
[21:28] don't really know what to do. And I find
[21:30] that, you know, when I end up in this
[21:33] situation when programming, it reminds
[21:35] me a lot of this particular tweet, which
[21:37] I find very funny.
[21:39] >> [laughter]
[21:44] >> So, maybe using optional types is not
[21:48] always less restrictive. Maybe it's
[21:49] actually more restrictive. So, let's try
[21:50] again.
[21:51] Let's instead implement the functions in
[21:52] a different order.
[21:54] And let's start by implementing this
[21:56] notify about failure function. And
[21:57] because it's much easier, we're going to
[21:59] make it not optional. But of course, in
[22:01] this case we've actually just pushed the
[22:02] problem to this other function where now
[22:04] all of a sudden we have to decide what
[22:07] we're going to do in this particular
[22:08] case where we don't have a user on hand.
[22:10] But there is one key difference between
[22:13] these two things, which is actually
[22:15] quite useful,
[22:16] which is that we've actually moved the
[22:17] obligation of where to handle the
[22:19] failure from one place to the other. So,
[22:22] by changing the types, we're able to
[22:25] decide, and this is kind of the parse
[22:27] don't validate idea,
[22:29] by changing the types, you can move
[22:31] where the different, you know, failure
[22:32] conditions actually end up happening.
[22:34] And that to me is really um such a big
[22:38] point of of modeling your types in a
[22:41] particular way. In some cases, they
[22:42] might have a lot of different cases at
[22:44] the sort of input to your program
[22:45] because there's lots of different
[22:47] failure modes. But then once you've
[22:48] handled that failure those failure
[22:49] modes, then you can narrow the set. So,
[22:52] um
[22:53] just to recap what we've seen so far.
[22:57] Defining your data's positive space is
[22:59] very good,
[23:00] rather than its negative space.
[23:01] Decoupling your representation from its
[23:03] interpretation is very helpful. Using
[23:05] type definitions to encode the
[23:08] obligations necessary to write total
[23:09] functions allows you to um basically
[23:12] take advantage of the type system to
[23:14] prove those invariants rather than just
[23:16] uh have a a low confidence guess. And
[23:19] then you can use you can change your
[23:21] types to push obligations around to the
[23:23] places best equipped to handle them. And
[23:25] this is a very simple concept, but in my
[23:28] experience um I see a lot of people who
[23:31] say have read parse and validate and
[23:32] they get very confused because they
[23:34] think, well, you know, I need to
[23:36] have some email address type that then
[23:38] pins down the type of every email
[23:40] address every everywhere in my system.
[23:42] And I don't really understand why people
[23:44] um
[23:45] feel that that is necessary. I just
[23:46] represent email addresses as strings
[23:48] because there is not actually any
[23:49] situation where I would need to look at
[23:52] the structure of an email address. I'm
[23:53] just going to hand it off to my, you
[23:54] know, email service. So, the way that I
[23:56] think about it is I just want to make my
[23:57] types as simple as possible, but no
[23:59] simpler.
[24:00] Um so, one final point that I want to
[24:04] mention here before I open things up to
[24:07] questions is
[24:10] um I I I wanted to make it clear that I
[24:12] do not think that fancy type system
[24:13] features are bad. Fancy type system
[24:15] features provide an awful lot of
[24:17] convenience. For example, going back to
[24:19] the non-empty list example,
[24:22] TypeScript has this feature which I
[24:24] think they call like variadic tuple
[24:26] types um where you can do this sort of
[24:28] splat the spread operation and this
[24:30] allows you to model a non-empty list.
[24:32] And the thing that's really great about
[24:33] this is that I mean, it's an array not a
[24:35] list in in TypeScript, but point is the
[24:37] same. This still allows you to just use
[24:39] all the methods on array and it's very
[24:40] easy and it's very convenient. This is
[24:42] not a bad thing. This is great. If you
[24:43] have access to a feature like this, by
[24:45] all means take advantage of it. Just do
[24:48] not get caught up on it and start
[24:49] thinking, well, you know, this means
[24:51] that we absolutely need to use those
[24:54] things to model all kinds of invariants.
[24:55] And if your language doesn't have some
[24:57] fit for purpose feature for keeping
[24:58] track of something like this, then it's
[25:00] just impossible, and the type system
[25:01] needs to be improved. We need to have
[25:03] dependent types. That's not really true.
[25:05] And
[25:06] that's it. That's all I have to say.
[25:13] >> [applause]
[25:18] [applause]
[25:20] >> Questions?
[25:28] Thanks, good talk. I have tried to use
[25:32] something called the type state pattern
[25:34] in Rust. Have you heard of this? This is
[25:36] like
[25:36] >> Yes.
[25:37] >> Okay. When it keeps you from calling
[25:40] certain functions when the enums in a
[25:42] certain value. Have you ever tried to
[25:45] make this ergonomic and ended up being
[25:47] awful? What are your thoughts on it?
[25:49] >> Yeah, that's a good question. I mean, I
[25:50] think
[25:52] the way that I feel is that there's lots
[25:54] of sort of benefits to
[25:57] using type systems that are or using
[25:59] type type systems to model particular
[26:01] things that really do just tend to be a
[26:03] matter of sort of usability ergonomics.
[26:05] For example, like sometimes people will
[26:06] like to introduce type wrappers for
[26:08] different types of IDs. Like maybe you
[26:10] have a user ID and a post ID or
[26:11] something, and you don't want to confuse
[26:13] those. Or um another example that people
[26:15] sometimes give are like keeping things
[26:16] with different units distinct. And that
[26:19] definitely does Oops, I'm going to fall
[26:20] off the fall off the platform here. Um
[26:23] it definitely does help to avoid
[26:25] accidentally confusing those things, but
[26:27] it doesn't really add type safety. It's
[26:29] just sort of adds a speed bump. Now, a
[26:30] speed bump can be useful, um but it can
[26:33] also be annoying, right? It really just
[26:34] kind of depends. So, I think for those
[26:36] sorts of things, like the the the
[26:37] examples that I'm trying to focus on
[26:38] here are that this is like a concrete
[26:40] case where it prevents you from writing
[26:42] oops, I needed to have the value be in a
[26:44] particular form, but there's some case
[26:45] that I don't want to handle. Um I find
[26:47] those much more sort of unambiguously
[26:49] useful, but there are other cases where
[26:51] like if you make a particular mistake a
[26:52] lot, maybe you want to introduce a speed
[26:54] bump. So, it really kind of depends on
[26:56] your use case and what the team happens
[26:58] to be.
[26:59] Um
[27:00] it's up to you.
[27:03] >> Uh what are your opinions on in OO
[27:05] languages where you have interfaces, for
[27:08] example,
[27:11] mutability of collections? So, for
[27:13] example, you might have a concrete
[27:15] dictionary type that's mutable, but
[27:16] actually the function or the data type
[27:18] only requires like an
[27:19] read-only dictionary. So, I saw a lot of
[27:22] things about concrete arrays, but what
[27:24] happens with OO languages that have
[27:27] these capabilities, for example, F sharp
[27:29] has some types product types. How do you
[27:31] reconcile that with these OO or
[27:33] interface-based systems?
[27:36] >> Um I'm not sure I entirely understand
[27:38] the question.
[27:38] >> So, when thinking about representation
[27:41] and interpretation,
[27:43] you can think of like interfaces a way
[27:44] of specifying the way they're
[27:45] interpreted.
[27:46] >> Yeah.
[27:47] >> So, would you focus on specifying
[27:49] concrete types or specifying just the
[27:51] interfaces?
[27:53] >> Yeah, that's a good question. I mean, I
[27:54] definitely think that like this
[27:56] particular school of data modeling is
[28:00] This is, you know, involves concrete
[28:02] types. And I think part of the advantage
[28:04] of using concrete types in this way,
[28:06] where you're able to pattern match on
[28:07] things, for example, is that
[28:10] like you
[28:12] Let me maybe give an example of this.
[28:15] It's possible to
[28:18] Uh
[28:18] let me jump back to here.
[28:22] It's possible to have, say, a definition
[28:25] of the non-empty list where you instead
[28:28] use an abstract type. And in the
[28:30] constructor, you just verify that this
[28:32] property is true. And then
[28:34] if it isn't, then you either return none
[28:38] or you throw or something like that. And
[28:39] then you only expose methods that
[28:41] maintain that invariant. And in some
[28:43] cases, that's super great. And in some
[28:45] cases, it's actually much easier to do
[28:48] than trying to model it in this sort of
[28:50] concrete way um because then you can
[28:52] just use some arbitrary property and
[28:53] arbitrary boolean properties are very
[28:54] powerful.
[28:55] The problem of course then is you now
[28:57] have this like surface area where you
[29:00] have to maintain the invariant. Now for
[29:01] something like this, maybe that's really
[29:02] really easy. But something that's really
[29:05] great about this is that it is
[29:07] impossible to break the invariant,
[29:10] right? There is no sort of blessed code
[29:12] that has to worry about it. So
[29:15] I think
[29:16] the people often conflate these two
[29:17] things, um but this is a stronger uh
[29:20] property and the other thing is that it
[29:22] allows you to kind of directly benefit
[29:24] from it. Like you can just get the first
[29:26] element. It's just there. It's available
[29:28] to you. Whereas in the case of like you
[29:30] have some abstract type, maybe you can
[29:32] define a method that gives you that
[29:33] first value, but of course it's going to
[29:35] be just like getting the first value out
[29:36] of the list and throwing if the
[29:38] invariant invariant is ever violated.
[29:40] So
[29:41] it sort of is that is a technique that
[29:44] allows you to model things that doesn't
[29:46] necessarily rely on the language,
[29:48] whereas this kind of integrates the
[29:49] invariants more deeply into the
[29:51] language. So I tend to prefer this, um
[29:53] you know, something that doesn't require
[29:55] me to worry about some blessed
[29:58] surface area, but I mean both are useful
[29:59] techniques.
[30:05] >> Hello. Uh so you used an example of, you
[30:08] know, constructively representing a time
[30:10] range as like a start with a duration
[30:11] rather than a start and an end time.
[30:14] Um a kind of a maybe obvious objection
[30:17] to this is, "Oh, well now every time I
[30:18] need to know what the end time is, I
[30:20] need to do a computation."
[30:21] Um but the benefit is that like I can
[30:24] make sure that you know, this invariant
[30:25] is enforced by the representation here.
[30:27] It is the like when we think about like
[30:30] in runtime if like we need the end time
[30:32] a lot, like should we be expecting
[30:34] language runtimes to I don't know,
[30:36] privately memoize end time for us?
[30:38] Should we be doing this ourselves? How
[30:40] do we kind of reconcile this maybe more
[30:43] constructive representation with the
[30:45] performance trade-offs?
[30:46] >> That's a good question and I think
[30:48] actually like
[30:50] one of the things that is interesting
[30:52] about this particular example
[30:55] is that it's not entirely consistent
[30:56] with what I was saying here, which is
[30:58] that
[30:59] you know, modeling this particular
[31:01] constraint constructively doesn't
[31:02] necessarily reduce the number of cases
[31:04] that you have to handle in the code.
[31:05] There's not necessarily a situation
[31:06] where you would have to write
[31:08] like given the top representation here
[31:10] without that um you know, restriction
[31:12] invariant, you wouldn't necessarily have
[31:14] to throw um situations in which this has
[31:17] come up when I've been working on code
[31:18] is saying, "Well, okay, maybe I actually
[31:20] want to get the duration and I care that
[31:23] that duration is positive.
[31:25] So, in that case, it would be very nice
[31:27] to have this bottom representation
[31:28] because the duration just happens to be
[31:30] on hand. But, if I didn't care about
[31:32] that, if I really only care about the
[31:33] start and end times and I'm confident
[31:36] that you know, like the duration doesn't
[31:38] really matter where I'm constructing
[31:39] those values, I will have already um
[31:41] ensured that it meets the appropriate
[31:43] invariant, then maybe I would want to
[31:45] use the one on the top. So, again, it's
[31:46] just kind of uh
[31:48] I think it is useful to use the
[31:49] representation that for the specific
[31:52] code that you are writing happens to be
[31:54] the most useful. It's not really about
[31:55] trying to like capture every invariant
[31:58] about your data
[31:59] in the types. It's It's just the ones
[32:01] that allow you to avoid writing panic.
[32:06] >> I was just going to ask about your
[32:08] opinion on dependently typed languages
[32:11] uh like Idris. Do you think that's the
[32:13] way forward or is it more more
[32:16] complication than we need or what do you
[32:17] think?
[32:19] >> I think I know enough to say I do not
[32:21] know. Um
[32:23] I have used and amply typed languages.
[32:26] Haskell supports some limited forms of
[32:29] dynamic typing. Um TypeScript even
[32:30] supports some limited forms of dynamic
[32:32] typing.
[32:33] Or not dynamic typing, dependent typing,
[32:35] sorry. Um
[32:37] and I think that they are useful in some
[32:39] situations, in some situations maybe not
[32:41] worth it. I think the
[32:45] there's always it's always going to be a
[32:46] matter of opinion how much something
[32:49] like that is worthwhile, especially
[32:50] because different domains require
[32:53] different degrees of confidence. Like I
[32:55] work on a code base where we do care a
[32:57] lot about code working. Like the cost of
[33:00] failure is relatively high. In some
[33:02] other domains it's even higher. And so I
[33:04] think as with sort of all engineering
[33:05] trade-offs like that, you can kind of
[33:07] dial it in depending on what you happen
[33:09] to be doing. Um,
[33:11] I think when it comes to things like
[33:13] dependent types,
[33:15] one of the big challenges is code reuse.
[33:17] As you as your types get more and more
[33:19] precise, then it becomes harder and
[33:20] harder to reuse things because you need
[33:22] a specific fit for purpose model for
[33:25] each thing that makes it easy in your
[33:26] specific use case. So, because so much
[33:29] of engineering kind of depends on the
[33:30] network effects of library supports and
[33:32] things like that, um, I'm not sure if it
[33:34] will ever sort of take take off in the
[33:36] mainstream, but maybe it will, I don't
[33:37] know. I don't think I know how software
[33:39] engineering is going to evolve.
[33:41] >> Uh,
[33:42] excuse me. Oh, okay. Uh, so, thank you
[33:44] for the talk, but uh,
[33:46] I think I did not quite understand the
[33:51] structure where you said
[33:52] that a non-empty list is either a T or a
[33:57] and then a list of T.
[33:59] Uh, question with with this is that
[34:02] given that in most languages there is a
[34:05] specific
[34:06] interface that list is required to
[34:09] implement,
[34:10] how are you going to be
[34:13] certain that the non-empty list will
[34:16] also be a list and will also be accepted
[34:19] in the same places? Because
[34:21] maybe it's not very clear in the
[34:25] uh, list example, but in the non-empty
[34:27] list example, but there are other cases
[34:29] where where subtypes must
[34:32] implement the same interface, no matter
[34:35] despite their structure
[34:38] being different.
[34:40] >> Yeah, I mean, I think
[34:41] like
[34:42] I think the question is, you know, in in
[34:44] the case where you have a non-empty
[34:45] list, then
[34:48] um
[34:48] like would you have to implement the
[34:50] list interface? And would that cause
[34:53] trouble? Like would you be able to
[34:54] implement the list interface in this
[34:56] particular case because it And I mean,
[34:58] if the answer is no, then of course it
[35:00] doesn't implement the list interface.
[35:01] It's not a list like in in that sense.
[35:03] Um if there's, you know, the if you're
[35:06] if you want to be able to implement a
[35:08] list where one of the methods is like
[35:09] remove all the elements, then of course
[35:11] like it would not be a list in in that
[35:14] sense. So it really just kind of depends
[35:15] on what the interface is. But of course
[35:17] like if in a the the list interface in
[35:20] your language of choice just
[35:22] allows you to like get particular
[35:24] elements out of the list, then you could
[35:25] implement that. Um
[35:28] Obviously, whether or not that's worth
[35:29] while again is is a a judgment call that
[35:32] you have to make. Um I certainly don't
[35:34] think that rigorously applying this in
[35:37] every single situation is necessary.
[35:39] There's absolutely cases in our code
[35:41] base where we have a a just like this
[35:42] should never happen um throw. But but
[35:45] it's a trade-off.
[35:46] >> Also, it's again
[35:48] it's a trade-off between whether
[35:50] re-implementing the the list interface
[35:52] for this particular type is maybe worth
[35:54] it or not.
[35:55] >> Right.
[35:56] >> Okay. Thanks.
[35:56] >> Yeah.
[35:57] >> Thank you very much.
[36:00] >> I'm curious how you apply this
[36:03] philosophy towards error handling
[36:05] because, you know, in like on the one
[36:06] side in like the Rust camp, you have the
[36:07] very explicit like enum based um
[36:10] explicitly enumerating all of your
[36:12] different error types. Then in languages
[36:13] like say Python or JavaScript, you've
[36:15] got the try-catch, just handle whatever
[36:17] comes your way. How do you decide when
[36:20] to apply this sort of constructive
[36:21] modeling philosophy to error handling?
[36:25] >> Yeah, it's a good question. I mean, I
[36:26] think
[36:28] I think my answer to a lot of questions
[36:29] is well, it depends.
[36:31] Um
[36:32] I think that to some extent, of course,
[36:34] it's it's a matter of ecosystem idiom.
[36:36] The two are mostly equivalent. Like,
[36:38] they're mostly interchangeable with each
[36:40] other. I think the major difference is
[36:42] just that um one of them is checked and
[36:44] the other one is not, right? Like, one
[36:46] of them sort of says these are you have
[36:48] to declare what the what the results
[36:49] are. Um Java, of course, even has
[36:52] checked exceptions, which kind of makes
[36:54] the parallel a little bit closer. Those
[36:56] turned out to be perhaps not very
[36:57] ergonomic to work with for a variety of
[36:59] reasons. They they don't have ways to
[37:00] abstract over the exception list and
[37:02] things like that. Um but even so, in
[37:05] principle, they're not necessarily that
[37:06] different. So, I think
[37:08] really the trade-off there is just
[37:11] like, you can design a system in such a
[37:12] way where
[37:14] you're using try-catch all over the
[37:15] place, and that's just the way that you
[37:17] handle exceptions. Um I think that it's
[37:19] nice to have the structured exceptions.
[37:20] I think the way that we tend to do it is
[37:22] that we use exceptions for like fatal
[37:24] errors, where maybe we just want to fail
[37:25] the whole request, or like something
[37:27] horrible happened. Um you know, we're
[37:28] going to take out the whole process, but
[37:30] then if there's something that we are
[37:31] going to handle, then we're going to
[37:33] return that in some structured way, so
[37:34] it makes it clear what the potential
[37:36] failure modes are. And that works well
[37:38] for us, but
[37:40] again, it's up to you.
[37:43] >> I am Paul. I have a sort of
[37:48] practical question about when you're
[37:51] interfacing with type systems. There's
[37:52] many different types of type systems,
[37:54] unfortunately, with different semantics,
[37:55] where you have like the borrow checker
[37:57] in Rust that is a semantic model around
[38:00] the like the LLVM machine model, you
[38:03] know, in some sort of very reduced way.
[38:05] Is there a practice when you are taking
[38:08] people who might not have much
[38:10] experience with type systems into a code
[38:12] base and saying
[38:14] this type is for this specific area. Is
[38:18] there is there some sort of like
[38:20] guiding
[38:22] uh
[38:24] like
[38:25] tool tool book that you have around
[38:27] that?
[38:28] >> Um I'm not entirely sure I understand
[38:30] the question. You're saying like could
[38:32] you give an example maybe?
[38:33] >> So for instance, like if you are
[38:35] implementing a type in a type system
[38:39] that is trying to
[38:41] limit the range at which you are able to
[38:45] modify
[38:46] the implementation of that type in all
[38:49] the consuming um
[38:52] locations that are
[38:54] taking that type and using the data
[38:57] within that.
[38:58] Um
[38:59] Is there like sort of a
[39:02] way in which it make makes it obvious
[39:05] about
[39:07] how I I could modify that type if you
[39:10] wrote it?
[39:12] >> Um
[39:14] I think I still might not entirely
[39:17] understand what Are you saying like
[39:18] suppose that you have some type
[39:20] definition and it was designed with a
[39:22] particular intent and it might not be
[39:25] clear to some subsequent programmer like
[39:28] who might modify the type that that
[39:29] intent was there and what intent should
[39:32] be preserved.
[39:34] Um
[39:35] I mean I certainly think that's a really
[39:36] great situation to write a comment. I
[39:38] think
[39:39] something that's sort of funny is for my
[39:41] entire career I feel like I've
[39:43] definitely been the sort of person to
[39:44] encode a view say, "Oh, can we add a
[39:46] comment about this?" And now with LLMs I
[39:48] spend almost all of my code reviews
[39:49] saying, "Please delete every single
[39:51] comment."
[39:52] >> [laughter]
[39:54] >> Um but I think
[39:56] my opinion has always been that like why
[39:58] comments are really useful and saying
[40:01] like something that is not possible to
[40:02] infer just from reading the code,
[40:03] something like that, like this type is
[40:05] intended to to preserve this
[40:07] environment. That's really really useful
[40:09] rather than just saying like this user
[40:11] type represents users maybe less useful.
[40:14] >> All All I'm going to snag the last
[40:16] question here and then we'll go to
[40:17] lunch. Um so you've sort of pulled some
[40:20] cold water poured some cold water on
[40:22] like type system innovations that people
[40:25] are excited about like TypeScript for
[40:26] example, which also reminds me uh to
[40:29] call out rugbrain.dev. We've got Carson
[40:31] Gross, the author of that here and in
[40:32] there there's a line something like type
[40:35] system good just not too much, you know,
[40:37] so I like that. But I'm curious, are
[40:39] there any um innovations in type systems
[40:42] that you are excited about that you do
[40:43] think will be more fruitful?
[40:45] >> That's a really good question. Um
[40:49] I think that
[40:53] my answers are probably going to be
[40:57] in some ways
[40:58] idiosyncratic to me and the way that I
[41:00] write code. Like Haskell has some
[41:02] features that I really really like. Um
[41:04] there's the perhaps unhelpfully named
[41:07] generalized algebraic data types, um
[41:10] which doesn't really describe anything
[41:11] about what it does, but it sort of
[41:12] extends this type of data modeling where
[41:14] you can sort of restrict um like you can
[41:17] have an enum where certain cases are
[41:18] restricted based on
[41:20] uh some some static statically tracked
[41:22] information. Um in all my time writing
[41:24] Haskell and using all the different type
[41:26] system fancy type system features, that
[41:27] was the one that I found the most
[41:30] directly useful.
[41:32] Which I was a little surprised by like
[41:33] it has this really scary name. Um
[41:35] unfortunately, it's a little bit hard to
[41:36] explain without some code examples.
[41:38] I think that that is fruitful in Haskell
[41:41] because of the way that it sort of
[41:43] integrates with all the other features
[41:44] that Haskell has. So I don't know that I
[41:46] could easily say, well, you know, it's
[41:47] going to be the future of statically
[41:49] typed programming.
[41:50] Um
[41:51] I definitely also think that structural
[41:52] typing is something that has not been
[41:55] seen that much outside of like gradually
[41:58] typed languages. Um but I would really
[42:00] love to see more languages that are
[42:02] designed to be statically typed from the
[42:04] ground up that still utilize a lot of
[42:05] structural typing because I think it
[42:07] makes doing a lot of these things just a
[42:09] lot more convenient. It cuts down on
[42:10] boilerplate and when things are easier
[42:12] people tend to use them. So,
[42:15] >> It's wonderful. Thank you.
[42:18] >> [applause]
[42:24] [applause]
